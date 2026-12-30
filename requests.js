// Interpreta las peticiones de una aplicación Ragnos: qué módulo y qué acción
// fueron, qué se envió y si algo salió mal. Aquí también se ocultan los secretos.
const HIDDEN = "•••";
const MAX_VALUE = 500;

// Método público de RDatasetController → acción que ve la persona.
const ACTIONS = {
  getAjaxGridData: "actList",
  formProcess: "actSave",
  save: "actSave",
  getFormData: "actForm",
  ajaxdelete: "actDelete",
  delete: "actDelete",
  search: "actLookup",
  searchByAjax: "actLookup",
  tableByAjax: "actLookup",
  getRecordByAjax: "actLookup",
  history: "actHistory",
  bulk: "actBulk",
  import: "actImport",
  savedFilters: "actFilters",
  genericAdvancedReport: "actReport",
  file: "actFile",
};

const SECRET_NAME = /pass|pword|pwd|contrase|senha|secret|token|csrf|otp|recovery|backup_code|api_?key|private_?key|cookie|session|authorization/i;
// Contraseñas cifradas, tokens JWT y claves largas, se llamen como se llamen.
const SECRET_VALUE = /\$(?:2[aby]|argon2\w*)\$|\beyJ[\w-]{10,}\.|\b[A-Fa-f0-9]{32,}\b|\bBearer\s/;
const SECRET_PATH = /(?:^|\/)(?:login|logout|register|auth|magic-link|perfil|profile|password|verificar|verify|two-factor|2fa)(?:\/|$)/i;
// Lo que DataTables manda siempre y no ayuda a entender la petición.
const NOISE = /^(?:columns\[|draw$|_$|search\[regex\]$|search\[fixed\])/;

function hideSecret(name, value, path) {
  const secret = SECRET_NAME.test(name) || SECRET_VALUE.test(value) || SECRET_PATH.test(path);
  if (secret && value !== "") return HIDDEN;
  return value.length > MAX_VALUE ? `${value.slice(0, MAX_VALUE)}…` : value;
}

function readMultipart(text) {
  const boundary = text.split(/\r?\n/, 1)[0];
  if (!boundary.startsWith("--")) return [];
  return text.split(boundary).flatMap((part) => {
    const name = part.match(/content-disposition:[^\n]*?\bname="([^"]*)"/i)?.[1];
    if (name === undefined) return [];
    const file = part.match(/\bfilename="([^"]*)"/i)?.[1];
    return [[name, file ?? part.split(/\r?\n\r?\n/).slice(1).join("\n\n").replace(/\r?\n$/, "")]];
  });
}

function readSent(request, path) {
  const pairs = [...new URL(request.url).searchParams];
  const { text = "", mimeType = "" } = request.postData ?? {};
  if (/json/i.test(mimeType)) {
    try {
      const data = JSON.parse(text);
      if (data && typeof data === "object") {
        // Dentro de un objeto puede haber secretos con cualquier nombre.
        for (const [name, value] of Object.entries(data)) {
          const flat = value && typeof value === "object" ? JSON.stringify(value) : String(value ?? "");
          pairs.push([name, flat !== "" && value && typeof value === "object" && SECRET_NAME.test(flat) ? HIDDEN : flat]);
        }
      }
    } catch {
      // Cuerpo que no se entiende: no se muestra.
    }
  } else if (/multipart/i.test(mimeType)) {
    pairs.push(...readMultipart(text));
  } else if (/urlencoded/i.test(mimeType)) {
    pairs.push(...new URLSearchParams(text));
  }
  return pairs
    .map(([name, value]) => [name, name === "sFilter" ? decodeFilter(value) : value])
    .filter(([name]) => !NOISE.test(name))
    .map(([name, value]) => ({ name, value: hideSecret(name, value, path) }));
}

// Los filtros del listado viajan en JSON dentro de base64.
function decodeFilter(value) {
  try {
    const bytes = Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
    return JSON.stringify(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return value;
  }
}

function header(list, name) {
  return (list ?? []).find((item) => item.name.toLowerCase() === name)?.value;
}

// Devuelve null si la petición no es de la aplicación (imágenes, estilos, la propia extensión…).
function readRequest(har, origin) {
  const type = har._resourceType;
  const { request, response } = har;
  if (!["document", "xhr", "fetch"].includes(type) || !/^https?:/.test(request.url)) return null;
  const url = new URL(request.url);
  if (type !== "document" && url.origin !== origin) return null;
  if (header(request.headers, EXTENSION_HEADER) || url.searchParams.has("debugbar") || url.searchParams.has("debugbar_time")) return null;

  return {
    origin: url.origin,
    path: url.pathname,
    type,
    method: request.method,
    status: response.status,
    location: header(response.headers, "location") ?? "",
    ms: Math.round(har.time),
    time: new Date(har.startedDateTime),
    recordId: /^[a-f0-9]{32}$/.exec(header(response.headers, "x-ragnos-devtools") ?? "")?.[0] ?? null,
    sent: readSent(request, url.pathname),
    counts: null,
    problem: null,
  };
}

// "/home/ana/proyecto/app/Models/X.php" → "app/Models/X.php"
function shortPath(file) {
  return String(file).replaceAll("\\", "/").replace(/^.*\/(?=(?:vendor|app|src|public|writable)\/)/, "")
    .replace(/^APPPATH\//, "app/").replace(/^SYSTEMPATH\//, "system/").replace(/^ROOTPATH\//, "");
}

function shortenPaths(text) {
  return text.replace(/(?:[A-Za-z]:)?[\\/][^\s:'"]*[\\/](?=(?:vendor|app|src|writable)[\\/])/g, "");
}

// Anota en la entrada qué respondió el servidor. No conserva los registros recibidos.
function readAnswer(entry, body) {
  let json = null;
  try {
    json = JSON.parse(body);
  } catch {
    // Una página HTML.
  }

  const total = Number(json?.recordsTotal);
  if (Array.isArray(json?.data) && Number.isFinite(total)) {
    entry.counts = { shown: Number(json.recordsFiltered ?? total), total };
  }

  if (entry.status === 0) {
    entry.problem = { kind: "cancelled", minor: true };
  } else if (entry.status >= 500) {
    const problem = { kind: "server" };
    if (json?.message) {
      problem.message = shortenPaths(String(json.message));
      if (json.file) problem.at = `${shortPath(json.file)}:${json.line}`;
      // Solo archivo, línea y función: los argumentos pueden llevar datos.
      problem.trace = (Array.isArray(json.trace) ? json.trace : [])
        .map((frame) => `${shortPath(frame.file ?? "?")}:${frame.line ?? "?"} ${frame.class ?? ""}${frame.type ?? ""}${frame.function ?? ""}`)
        .slice(0, 40);
      problem.from = problem.trace.find((frame) => frame.startsWith("app/"));
    } else if (body) {
      const page = new DOMParser().parseFromString(body, "text/html");
      const clean = (node) => node?.textContent.replace(/\s+/g, " ").trim().slice(0, 600);
      page.querySelector("h1 ~ p a[rel=noreferrer]")?.remove(); // el enlace "search →" de CodeIgniter
      problem.message = [clean(page.querySelector("h1")), clean(page.querySelector("h1 ~ p"))].filter(Boolean).join(": ");
      problem.message = shortenPaths(problem.message);
    }
    entry.problem = problem;
  } else if (entry.status === 403) {
    // Un token CSRF vencido también responde 403, pero no es falta de permiso.
    const expired = /SecurityException/.test(json?.title ?? json?.type ?? "");
    entry.problem = {
      kind: expired ? "expired" : "forbidden",
      message: String(json?.errors?.general_error ?? json?.message ?? ""),
    };
  } else if (entry.status === 401 || (entry.status >= 300 && entry.status < 400 && /\/login(?:[/?#]|$)/.test(entry.location))) {
    entry.problem = { kind: "login" };
  } else if (json?.result === "error" || (entry.status >= 400 && json?.errors)) {
    const { general_error: general, ...fields } = typeof json.errors === "object" && json.errors ? json.errors : {};
    entry.problem = {
      kind: Object.keys(fields).length ? "validation" : "rejected",
      message: general ? String(general) : "",
      fields: Object.entries(fields).map(([name, text]) => ({ name, text: String(text) })),
    };
  } else if (entry.status >= 400) {
    entry.problem = { kind: "status", message: String(json?.error ?? json?.messages?.error ?? json?.message ?? "") };
  }
}

// "/tienda/index.php/Ventas/Clientes/getFormData/12" → módulo Ventas/Clientes, acción abrir registro.
function locate(entry, basePath) {
  let path = entry.path;
  if (basePath && path.startsWith(`${basePath}/`)) path = path.slice(basePath.length);
  const parts = path.replace(/^.*?\/index\.php(?=\/|$)/, "").split("/").filter(Boolean);
  const index = parts.findIndex((part, i) => i > 0 && Object.hasOwn(ACTIONS, part));
  if (index < 0) return { module: parts.join("/") || "/", action: entry.type === "document" ? "actOpen" : null, call: "" };
  const call = parts[index];
  let action = ACTIONS[call];
  if (action === "actList" && sentValue(entry, "search[value]")) action = "actSearch";
  if (action === "actForm" && parts[index + 1] === "new") action = "actNew";
  return { module: parts.slice(0, index).join("/"), action, call };
}

function sentValue(entry, name) {
  return entry.sent.find((item) => item.name === name)?.value ?? "";
}

// Consultas de trabajo interno: la estructura de las tablas y quién es el usuario.
const SCHEMA_QUERY = /^(?:PRAGMA|SHOW |DESCRIBE |SET )|INFORMATION_SCHEMA|SQLITE_MASTER|\bpg_catalog\b|\bRDB\$|\b(?:USER|ALL)_(?:TAB|CONS|IND|OBJECTS)|\bsys\.|SESSION_USER|@@OPTIONS|\bc\.name AS COLUMN_NAME/i;
const ACCOUNT_QUERY = /\bgen_(?:usuarios|permisos|gruposdeusuarios)\b/i;

function isInternal(query, record) {
  if (query.failed) return false;
  return SCHEMA_QUERY.test(query.sql)
    || (ACCOUNT_QUERY.test(query.sql) && !ACCOUNT_QUERY.test(record.dataset?.table ?? ""));
}
