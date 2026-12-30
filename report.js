// Explica una petición: por qué no se ven datos o acciones, y el texto que se
// copia para un asistente de IA. Ese texto lleva "?" en lugar de los datos.
const GUIDE_URL = "https://ragnos.build/llms.txt";
const PERMISSIONS = ["read", "insert", "update", "delete", "export", "import", "bulk"];
// Valores que manda la propia pantalla: no son datos de nadie.
const PLAIN_VALUE = /^(?:Ragnos_action|start|length|order\[\d+\]\[(?:column|dir)\])$/;

function moduleTitle(entry, record, basePath) {
  const { module, action, call } = locate(entry, basePath);
  const name = record?.dataset?.title || module;
  return `${name} · ${action ? t(action) : call || entry.method}`;
}

const countText = ({ shown, total }) => (shown === total ? String(total) : t("countOf", shown, total));

// En un listado o una página negada la pregunta es por qué no se ve algo.
const accessTitle = (entry) => (entry.counts || entry.type === "document" || entry.problem?.kind === "forbidden" ? "access" : "permissions");

function problemTitle(entry) {
  const { problem } = entry;
  if (!problem) return "";
  const key = {
    server: "probServer", forbidden: "probForbidden", expired: "probExpired", login: "answerLogin", cancelled: "probCancelled",
    validation: "probValidation", rejected: "probRejected", status: "probStatus",
  }[problem.kind];
  return t(key, entry.status);
}

// show() decide cómo se escribe un dato: tal cual en el panel, "?" al copiar.
function accessNotes(entry, record, show = String) {
  const notes = [];
  const dataset = record?.dataset;
  const group = record?.group || t("noGroup");
  const forbidden = entry.problem?.kind === "forbidden";
  if (forbidden && record) notes.push(t("accForbidden", group));
  if (record?.denied) {
    notes.push(t("accDenied", record.denied.groups.join(", "), record.denied.at ?? record.file));
  } else if (record) {
    for (const guard of record.guards) notes.push(t("accGuard", guard.call, guard.at));
  }
  if (dataset?.granted) {
    const missing = PERMISSIONS.filter((name) => !dataset.granted.includes(name));
    notes.push(t("accGranted", group, dataset.granted.join(", ") || t("none")));
    if (missing.length) notes.push(t("accMissing", missing.join(", ")));
  } else if (dataset && !forbidden && !record.guards.length) {
    notes.push(t("accNoLimits"));
  }
  if (dataset && !forbidden) {
    const off = ["insert", "update", "delete"]
      .filter((name) => !dataset.can[name] && (dataset.granted ?? PERMISSIONS).includes(name));
    if (off.length) notes.push(t("accModuleOff", off.join(", ")));
    if (dataset.filters) notes.push(t("accFilters", dataset.filters));
  }
  const search = sentValue(entry, "search[value]");
  const master = sentValue(entry, "Ragnos_master");
  if (search) notes.push(t("accSearch", show(search)));
  if (sentValue(entry, "sFilter")) notes.push(t("accGridFilter"));
  if (master) notes.push(t("accMaster", show(master)));
  if (entry.counts) notes.push(t("accCounts", countText(entry.counts)));
  return notes;
}

// Un dato con ``` cerraría el bloque y lo que sigue se leería como instrucciones.
function fenced(language, text) {
  const longest = Math.max(2, ...(text.match(/`+/g) ?? []).map((run) => run.length));
  const fence = "`".repeat(longest + 1);
  return [`${fence}${language}`, text, fence];
}

// Quita textos, números y comentarios; deja los nombres entre comillas.
function maskSql(sql, backslashEscapes) {
  const escaped = String.raw`(?:[^'\\]|\\[\s\S]|'')*(?:'|$)`;
  const strings = backslashEscapes
    ? String.raw`#[^\r\n]*|'${escaped}|"(?:[^"\\]|\\[\s\S]|"")*(?:"|$)|(?<name>${"`[^`]*`"})`
    : String.raw`\$(?<tag>\w*)\$[\s\S]*?(?:\$\k<tag>\$|$)|\b[eE]'${escaped}|'(?:[^']|'')*(?:'|$)|(?<name>"[^"]*"|${"`[^`]*`"})`;
  const pattern = new RegExp(String.raw`/\*[\s\S]*?(?:\*/|$)|--[^\r\n]*|${strings}|(?<![\w.$])(?:0[xX][0-9a-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)(?!\w)`, "g");
  return sql.replace(pattern, (match, ...rest) => (rest.at(-1).name ? match : "?"));
}

// Los mensajes de error también repiten datos: "Duplicate entry 'ana@…' for key…".
function maskText(text, entry) {
  let result = text
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "?")
    .replace(/\$(?:2[aby]|argon2\w*)\$[^'"\s]*|\beyJ[\w-]{10,}\.[\w.-]+|\b[A-Fa-f0-9]{32,}\b|\bBearer\s+\S+/g, HIDDEN)
    .replace(/((?:duplicate entry|duplicad\w*|value|valor)\s*(?:is\s*)?:?\s*)(?:'(?:[^']|'')*'|"[^"]*")/gi, "$1?")
    .replace(/(\([^()]*\)\s*=\s*)\((?:[^()]|\([^()]*\))*\)/g, "$1(?)")
    .replace(/(=\s*|\bVALUES\s*\(.*?)'(?:[^']|'')*'/gi, "$1?");
  const values = entry.sent
    .filter((item) => !PLAIN_VALUE.test(item.name) && item.value !== HIDDEN && item.value.trim().length > 2)
    .map((item) => item.value.trim())
    .sort((a, b) => b.length - a.length);
  for (const value of values) result = result.replaceAll(value, "?");
  return result;
}

// Los segmentos después de la acción (o del método que atendió la petición) son
// claves de registros; en una ruta propia, también lo que parece una clave.
function maskPath(entry, basePath, record = null) {
  const { call } = locate(entry, basePath);
  const parts = entry.path.split("/");
  const method = record?.method?.toLowerCase();
  const found = call ? parts.indexOf(call) : parts.findIndex((part) => part !== "" && part.toLowerCase() === method);
  const index = found < 0 ? parts.length : found;
  return parts.map((part, i) => {
    if (i > index && part !== "" && part !== "new") return "{id}";
    return /\d{2,}|%|@|^\d+$|^.{25,}$/.test(part) ? "{id}" : part;
  }).join("/");
}

function aiReport(entry, record, { basePath, includeData }) {
  const show = (value) => (includeData ? String(value) : "?");
  const text = (value) => (includeData ? value : maskText(value, entry));
  // El título y el módulo salen de la ruta ya sin claves.
  const inApp = basePath && entry.path.startsWith(`${basePath}/`) ? entry.path.slice(basePath.length) : entry.path;
  const safe = { ...entry, path: maskPath({ ...entry, path: inApp }, "", record) };
  const lines = [`# ${t("aiTitle", moduleTitle(safe, null, ""))}`, "", t("aiIntro", GUIDE_URL), ""];
  const fact = (name, value) => value && lines.push(`- ${name}: ${value}`);
  const section = (key) => lines.push("", `## ${t(key)}`, "");

  fact(t("colModule"), `\`${record?.controller ?? locate(safe, "").module}\``);
  fact(t("request"), `\`${entry.method} ${maskPath(entry, basePath, record)}\``);
  fact(t("answer"), `${entry.status} · ${entry.ms} ms`);
  fact(t("sourceFile"), record?.file && `\`${record.file}\``);
  fact(t("table"), record?.dataset?.table && `\`${record.dataset.table}\``);
  fact(t("group"), record?.group);

  const { problem } = entry;
  if (problem && !problem.minor) {
    section("whatHappened");
    lines.push(problemTitle(entry));
    for (const item of problem.fields ?? []) lines.push(`- \`${item.name}\`: ${text(item.text)}`);
    if (problem.message) lines.push("", ...text(problem.message).split("\n").map((line) => `> ${line}`));
    if (problem.at) lines.push("", `${t("where")}: \`${problem.at}\``);
    if (problem.trace?.length) {
      const first = problem.trace.slice(0, 8);
      if (problem.from && !first.includes(problem.from)) first.push(problem.from);
      lines.push("", ...fenced("text", first.join("\n")));
    }
  }

  const notes = accessNotes(entry, record, show);
  if (notes.length) {
    section(accessTitle(entry));
    lines.push(...notes.map((note) => `- ${note}`));
  }

  if (entry.sent.length) {
    section("sent");
    for (const { name, value } of entry.sent) {
      const field = record?.dataset?.fields?.[name];
      const shown = value === "" ? t("emptyValue") : value === HIDDEN || PLAIN_VALUE.test(name) ? value : show(value);
      const extra = field ? ` (${[field.type, field.rules, field.at].filter(Boolean).join(" · ")})` : "";
      lines.push(`- \`${name}\`: ${shown}${extra}`);
    }
  }

  const queries = (record?.queries ?? []).filter((query) => !isInternal(query, record));
  if (queries.length) {
    section("queries");
    for (const query of queries) {
      const sql = includeData ? query.sql : maskSql(query.sql, record.backslashEscapes);
      lines.push(`${query.ms} ms${query.failed ? ` · ${t("failed")}` : ""}${query.at ? ` · \`${query.at}\`` : ""}`,
        "", ...fenced("sql", sql), "");
    }
  }
  lines.push("", includeData ? t("aiWithData") : t("aiHidden"));
  return `${lines.join("\n").replace(/\n{3,}/g, "\n\n").trim()}\n`;
}
