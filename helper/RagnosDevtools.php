<?php

/**
 * Ayudante de Ragnos DevTools (opcional, solo para desarrollo).
 * Helper for Ragnos DevTools (optional, development only).
 *
 * Copia este archivo a app/Config/ y agrega al final de app/Config/Events.php:
 * Copy this file to app/Config/ and add at the end of app/Config/Events.php:
 *
 *     if (ENVIRONMENT === 'development') {
 *         require_once __DIR__ . '/RagnosDevtools.php';
 *     }
 *
 * Anota qué hizo cada petición (dataset, consultas SQL, permisos, _filters() y
 * campos) y se lo entrega a la extensión de Chrome. No cambia las respuestas:
 * solo agrega la cabecera X-Ragnos-Devtools con el número de la anotación.
 *
 * - Fuera de "development", en la consola y para visitantes de internet no hace nada.
 * - Cada anotación solo la puede leer la misma sesión que la creó.
 * - No guarda lo enviado en los formularios. En el SQL oculta los valores de toda
 *   consulta que mencione contraseñas, tokens u otros secretos.
 * - Conserva como máximo 100 anotaciones, durante una hora, en writable/ragnos-devtools.
 */

use CodeIgniter\Database\Query;
use CodeIgniter\Events\Events;
use Ragnos\Controllers\RDatasetController;

final class RagnosDevtools
{
    private const MAX_QUERIES = 100;
    private const MAX_SQL     = 20000;
    private const MAX_FILES   = 100;
    private const MAX_AGE     = 3600;

    /** Columnas y tablas cuyo contenido nunca debe salir en el SQL. */
    private const SECRET = 'pass|pword|pwd|contrase|senha|secret|token|otp|totp|recovery|backup_code|api_?key|private_?key|sello|remember|auth_identities|ci_sessions';

    private string $id;
    /** @var list<array{query: Query, at: ?string}> */
    private array $queries = [];
    private int $total = 0;
    private bool $recording = true;
    /** @var array{groups: list<string>, at: ?string}|null */
    private ?array $denied = null;
    private ?RDatasetController $dataset = null;

    public static function start(): void
    {
        try {
            if (ENVIRONMENT !== 'development' || is_cli() || ! self::isLocalVisitor()) {
                return;
            }
            if (is_string($_GET['ragnos_devtools'] ?? null)) {
                self::answer($_GET['ragnos_devtools']);
            }
            (new self())->listen();
        } catch (Throwable $e) {
            self::log($e);
        }
    }

    /** Si el servidor quedó en "development" a la vista de internet, el ayudante no responde. */
    private static function isLocalVisitor(): bool
    {
        // Detrás de un proxy, REMOTE_ADDR es la del proxy: también cuentan las que él anota.
        $addresses = [$_SERVER['REMOTE_ADDR'] ?? ''];
        if (! empty($_SERVER['HTTP_X_FORWARDED_FOR'])) {
            array_push($addresses, ...explode(',', (string) $_SERVER['HTTP_X_FORWARDED_FOR']));
        }
        // Otros nombres con los que un proxy o un túnel dice quién llama.
        foreach (['HTTP_X_REAL_IP', 'HTTP_X_CLIENT_IP', 'HTTP_TRUE_CLIENT_IP', 'HTTP_CLIENT_IP'] as $header) {
            if (! empty($_SERVER[$header])) {
                $addresses[] = $_SERVER[$header];
            }
        }
        foreach ($addresses as $ip) {
            $ip = trim((string) $ip);
            if (filter_var($ip, FILTER_VALIDATE_IP) === false
                || filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) !== false) {
                return false;
            }
        }

        return empty($_SERVER['HTTP_FORWARDED']) && empty($_SERVER['HTTP_CF_CONNECTING_IP']);
    }

    private static function directory(): string
    {
        return WRITEPATH . 'ragnos-devtools/';
    }

    /** Identifica la sesión sin guardar su número. */
    private static function owner(?string $sessionId): ?string
    {
        return $sessionId === null || $sessionId === '' ? null : hash('sha256', 'ragnos-devtools' . $sessionId);
    }

    private static function sessionCookie(): ?string
    {
        $value = $_COOKIE[config('Session')->cookieName] ?? null;

        return is_string($value) ? $value : null;
    }

    private static function answer(string $id): never
    {
        $file   = preg_match('/^[a-f0-9]{32}$/D', $id) ? self::directory() . $id . '.json' : '';
        $record = $file !== '' && is_file($file) && filemtime($file) >= time() - self::MAX_AGE ? json_decode((string) file_get_contents($file), true) : null;
        $owner  = self::owner(self::sessionCookie());

        header('Content-Type: application/json; charset=UTF-8');
        header('Cache-Control: no-store');
        header('X-Content-Type-Options: nosniff');
        header('Cross-Origin-Resource-Policy: same-origin');
        if (! is_array($record) || $owner === null || ! in_array($owner, $record['owners'], true)) {
            http_response_code(404);
            exit('{"ragnosDevtools":null}');
        }
        exit(json_encode(['ragnosDevtools' => $record['data']], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE));
    }

    private function listen(): void
    {
        $this->id = bin2hex(random_bytes(16));
        header('X-Ragnos-Devtools: ' . $this->id);
        Events::on('DBQuery', function (Query $query): void {
            if (! $this->recording || ++$this->total > self::MAX_QUERIES) {
                return;
            }
            $this->queries[] = ['query' => clone $query, 'at' => $this->inspectTrace()];
        });
        // Ragnos lo dispara cuando checkUserInGroup() niega el acceso.
        Events::on('ragnos_group_denied', function (array $groups): void {
            $this->denied ??= ['groups' => $groups, 'at' => $this->inspectTrace()];
        });
        register_shutdown_function(function (): void {
            try {
                $this->recording = false;
                $this->save();
            } catch (Throwable $e) {
                self::log($e);
            }
        });
    }

    /** Línea de app/ que pidió la consulta y, de paso, el dataset que atiende la petición. */
    private function inspectTrace(): ?string
    {
        $at         = null;
        $controller = ltrim((string) $this->controller(), '\\');
        foreach (debug_backtrace(DEBUG_BACKTRACE_PROVIDE_OBJECT | DEBUG_BACKTRACE_IGNORE_ARGS) as $step) {
            $object = $step['object'] ?? null;
            if ($object instanceof RDatasetController && strcasecmp($object::class, $controller) === 0) {
                $this->dataset = $object;
            }
            $file = $step['file'] ?? '';
            if ($at === null && $file !== __FILE__ && str_starts_with($file, APPPATH)) {
                $at = self::relative($file) . ':' . $step['line'];
            }
        }

        return $at;
    }

    private function controller(): ?string
    {
        $name = service('router')->controllerName();

        return is_string($name) ? $name : null;
    }

    private static function relative(string $file): string
    {
        return str_replace('\\', '/', str_starts_with($file, ROOTPATH) ? substr($file, strlen(ROOTPATH)) : basename($file));
    }

    private function save(): void
    {
        $owners = array_values(array_unique(array_filter([
            self::owner(self::sessionCookie()),
            self::owner(session_id() ?: null),
        ])));
        if ($owners === []) {
            return;
        }

        $data = $this->describe();
        $dir  = self::directory();
        if (! is_dir($dir)) {
            @mkdir($dir, 0700, true);
            @file_put_contents($dir . '.gitignore', "*\n");
        }
        $this->clean($dir);
        $json = json_encode(['owners' => $owners, 'data' => $data], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
        // Se escribe aparte y se renombra: así nunca se lee a medias.
        file_put_contents($dir . $this->id . '.tmp', $json);
        @chmod($dir . $this->id . '.tmp', 0600);
        rename($dir . $this->id . '.tmp', $dir . $this->id . '.json');
    }

    private function clean(string $dir): void
    {
        $files = [];
        foreach (glob($dir . '*') ?: [] as $file) {
            $files[$file] = (int) @filemtime($file);
        }
        arsort($files);
        $position = 0;
        foreach ($files as $file => $time) {
            if (++$position >= self::MAX_FILES || $time < time() - self::MAX_AGE) {
                @unlink($file);
            }
        }
    }

    private function describe(): array
    {
        $controller = $this->controller();
        $status     = http_response_code();
        $data       = [
            'version'    => 1,
            'status'     => $status,
            'ms'         => round((microtime(true) - (float) $_SERVER['REQUEST_TIME_FLOAT']) * 1000, 1),
            'controller' => $controller === null ? null : ltrim($controller, '\\'),
            'method'     => $controller === null ? null : service('router')->methodName(),
            'file'       => null,
            'group'      => $this->group(),
            'guards'     => [],
            'denied'     => $this->denied,
        ];

        $lines = ['fields' => [], 'guards' => []];
        if ($controller !== null && class_exists($controller, false)) {
            $class        = new ReflectionClass($controller);
            $data['file'] = self::relative((string) $class->getFileName());
            $lines        = $this->readSource($class, (string) service('router')->methodName());
            $data['guards'] = $lines['guards'];
        }

        $secrets = [];
        if ($this->dataset !== null) {
            $data['dataset'] = $this->describeDataset($this->dataset, $lines['fields']);
            foreach ($data['dataset']['fields'] as $name => $field) {
                if ($field['type'] === 'password') {
                    $secrets[] = preg_quote($name, '/');
                }
            }
        }

        $pattern         = '/' . implode('|', [self::SECRET, ...$secrets]) . '/i';
        $data['queries'] = array_map(fn (array $item): array => [
            ...self::sql($item['query'], $pattern),
            'ms'     => round((float) $item['query']->getDuration(6) * 1000, 2),
            'failed' => $item['query']->hasError(),
            'at'     => $item['at'],
        ], $this->queries);
        $data['queryCount'] = $this->total;
        // La extensión lo necesita para ocultar los valores del SQL al copiarlo.
        $data['backslashEscapes'] = $this->queries !== [] && self::isMySQL($this->queries[0]['query']);

        return $data;
    }

    private function group(): ?string
    {
        // La sesión puede estar ya cerrada para escritura, pero sus datos siguen en memoria.
        if (! isset($_SESSION)) {
            return null;
        }
        $auth = service('Admin_aut');

        return $auth->isLoggedIn() ? (string) $auth->getField('gru_nombre') : null;
    }

    private function describeDataset(RDatasetController $dataset, array $lines): array
    {
        $filters = new ReflectionMethod($dataset, '_filters');
        $file    = (string) $filters->getFileName();
        $model   = $dataset->getModel();
        $fields  = [];
        foreach ($dataset->getFieldsConfig() as $field) {
            $name          = $field->getFieldName();
            $fields[$name] = [
                'label' => $field->getLabel(),
                'type'  => $field->getType(),
                'rules' => (string) $field->getRules(),
                'at'    => $lines[$name] ?? null,
            ];
        }

        return [
            'title'   => $dataset->getTitle(),
            'table'   => $model->table ?? null,
            // null = el dataset no usa setPermissions(): no limita acciones por grupo.
            'granted' => $model->grantedActions ?? null,
            // Lo que permite el módulo a este usuario, con sus setCan*().
            'can' => [
                'insert' => (bool) $model->canInsert,
                'update' => (bool) $model->canUpdate,
                'delete' => (bool) $model->canDelete,
                'import' => (bool) $dataset->canImport(),
                'export' => $dataset->isAllowed('export'),
            ],
            'filters' => str_starts_with($file, APPPATH) ? self::relative($file) . ':' . $filters->getStartLine() : null,
            'fields'  => $fields,
        ];
    }

    /** Busca en el código dónde se declara cada campo y qué limita el acceso. */
    private function readSource(ReflectionClass $class, string $method): array
    {
        $fields = $guards = [];
        for (; $class && str_starts_with((string) $class->getFileName(), APPPATH); $class = $class->getParentClass()) {
            $file   = self::relative((string) $class->getFileName());
            $tokens = array_values(array_filter(
                PhpToken::tokenize((string) file_get_contents((string) $class->getFileName())),
                static fn (PhpToken $token): bool => ! $token->isIgnorable(),
            ));
            $public = $applies = true;
            foreach ($tokens as $i => $token) {
                if ($token->is([T_PUBLIC, T_PROTECTED, T_PRIVATE])) {
                    $public = $token->is(T_PUBLIC);
                } elseif ($token->is(T_FUNCTION) && ($tokens[$i + 1] ?? $token)->is(T_STRING)) {
                    // Lo que exige otra página del módulo no limita a esta.
                    $applies = ! $public || in_array(strtolower($tokens[$i + 1]->text), ['__construct', strtolower($method)], true);
                }
                if (! $token->is(T_STRING) || ($tokens[$i + 1]->text ?? '') !== '(' || ! ($tokens[$i - 1] ?? $token)->is(T_OBJECT_OPERATOR)) {
                    continue;
                }
                $argument = $tokens[$i + 2] ?? null;
                if (in_array($token->text, ['addField', 'addSearch'], true) && $argument?->is(T_CONSTANT_ENCAPSED_STRING)) {
                    // addSearch() suele venir después de addField(): vale la primera.
                    $fields[trim($argument->text, '\'"')] ??= $file . ':' . $token->line;
                } elseif ($applies && in_array($token->text, ['checkUserInGroup', 'setPermissions'], true)) {
                    $guards[] = ['call' => $this->callText($tokens, $i), 'at' => $file . ':' . $token->line];
                }
            }
        }

        return ['fields' => $fields, 'guards' => $guards];
    }

    private function callText(array $tokens, int $i): string
    {
        $text  = $tokens[$i]->text;
        $depth = 0;
        for ($j = $i + 1; isset($tokens[$j]); $j++) {
            $text .= $tokens[$j]->text . ($tokens[$j]->text === ',' ? ' ' : '');
            $depth += match ($tokens[$j]->text) { '(' => 1, ')' => -1, default => 0 };
            if ($depth === 0) {
                break;
            }
        }

        return mb_strimwidth(str_replace([', ]', ', )'], [']', ')'], $text), 0, 400, '…');
    }

    /** @return array{sql: string, hidden: bool, cut: bool} */
    private static function sql(Query $query, string $secret): array
    {
        $original = trim($query->getQuery());
        if (preg_match($secret, $original) !== 0) {
            $sql = preg_replace_callback(
                self::literals(self::isMySQL($query)),
                // Los nombres entre comillas se quedan; textos, números y comentarios no.
                static fn (array $match): string => isset($match['name']) ? $match[0] : '?',
                $original,
                flags: PREG_UNMATCHED_AS_NULL,
            );
        } else {
            // Contraseñas cifradas, tokens JWT y claves largas, estén donde estén.
            $sql = preg_replace(['/\$(?:2[aby]|argon2\w*)\$[^\'"\s]*+/', '/\beyJ[\w-]{10,}\.[\w.-]+/', '/\b[A-Fa-f0-9]{32,}\b/'], '?', $original);
        }
        $sql ??= '…';
        $cut = mb_strlen($sql, 'UTF-8') > self::MAX_SQL;

        // Los saltos de línea se conservan: sin ellos, un comentario "--" se llevaría el resto.
        return [
            'sql'    => $cut ? mb_substr($sql, 0, self::MAX_SQL, 'UTF-8') . '…' : $sql,
            'hidden' => $sql !== $original,
            'cut'    => $cut,
        ];
    }

    /** Comentarios, textos, nombres entre comillas y números de una consulta, en ese orden. */
    private static function literals(bool $isMySQL): string
    {
        $escaped = '(?:[^\'\\\\]++|\\\\.|\'\')*+(?:\'|$)';

        return '~/\*.*?(?:\*/|$)|--[^\r\n]*'
            . ($isMySQL
                ? '|\#[^\r\n]*|\'' . $escaped . '|"(?:[^"\\\\]++|\\\\.|"")*+(?:"|$)'
                : '|\$(?<tag>\w*)\$.*?(?:\$\k<tag>\$|$)|\b[eE]\'' . $escaped . '|\'(?:[^\']++|\'\')*+(?:\'|$)')
            . '|(?<name>`[^`]*+`' . ($isMySQL ? '' : '|"[^"]*+"') . ')|(?<![\w.$])(?:0[xX][0-9a-fA-F]++|\d++(?:\.\d++)?(?:[eE][+-]?\d++)?)(?!\w)~s';
    }

    /** Solo MySQL y MariaDB usan la barra invertida para escapar dentro de un texto. */
    private static function isMySQL(Query $query): bool
    {
        return ($query->db->DBDriver ?? '') === 'MySQLi';
    }

    private static function log(Throwable $e): void
    {
        log_message('error', 'RagnosDevtools: {message} ({file}:{line})', ['message' => $e->getMessage(), 'file' => $e->getFile(), 'line' => $e->getLine()]);
    }
}

Events::on('pre_system', RagnosDevtools::start(...));
