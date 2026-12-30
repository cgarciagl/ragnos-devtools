const SPEC_PATH = "/api/openapi.json";
const $ = (id) => document.getElementById(id);
const t = (key, ...args) => chrome.i18n.getMessage(key, args.map(String)) || key;

let detected = null; // lo último que se leyó de la pestaña: { origin, url }
let detection = 0;
let entry = null; // URL base ya comprobada, con /index.php si el servidor lo necesita
let modules = [];
let busy = false;

function el(tag, text, className) {
  const node = document.createElement(tag);
  // textContent: lo que responde el servidor nunca se interpreta como HTML.
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function setStatus(key, ...args) {
  $("status").textContent = t(key, ...args);
}

function setBusy(value) {
  busy = value;
  for (const id of ["explore", "detect", "check"]) $(id).disabled = value;
}

function clearModules() {
  entry = null;
  modules = [];
  $("modules").replaceChildren();
  $("tools").hidden = true;
}

// Una URL corregida a mano se recuerda para esa aplicación.
const savedKey = (url) => `base:${url}`;

function showBase(base) {
  detected = base;
  $("base-url").value = base ? localStorage.getItem(savedKey(base.url)) ?? base.url : "";
  setStatus(base ? "ready" : "errorPage");
}

async function onNavigated(url) {
  const turn = ++detection;
  const sameSite = detected && URL.canParse(url) && new URL(url).origin === detected.origin;
  if (!sameSite) {
    clearModules();
    showBase(null);
  }
  const base = await detectBase({ attempts: 15 }).catch(() => null);
  if (turn !== detection) return; // hubo otra navegación
  if (!sameSite) {
    showBase(base);
  } else if (base?.declared && base.url !== detected.url) {
    // Otra aplicación en el mismo servidor: http://localhost/uno y /dos.
    clearModules();
    showBase(base);
  }
}

function renderModule(module) {
  const details = el("details");
  const summary = el("summary");
  summary.append(el("strong", module.name), " ", el("code", module.path), " ",
    el("span", t("fieldCount", module.fields.length), "muted"));
  if (!module.canSave) summary.append(el("span", t("readOnly"), "badge"));
  module.badge = el("span");
  summary.append(module.badge);

  const table = el("table");
  const head = el("tr");
  for (const key of ["colField", "colLabel", "colType", "colRequired", "colDetails"]) {
    const th = el("th", t(key));
    th.scope = "col";
    head.append(th);
  }
  const thead = el("thead");
  thead.append(head);
  const tbody = el("tbody");
  for (const field of module.fields) {
    const row = el("tr");
    const name = el("td");
    name.append(el("code", field.name));
    const notes = [
      field.readOnly && t("readOnly"),
      field.options.length && t("options", field.options.join(", ")),
    ].filter(Boolean).join(" · ");
    row.append(name, el("td", field.label), el("td", field.type),
      el("td", field.required ? t("yes") : ""), el("td", notes));
    tbody.append(row);
  }
  table.append(thead, tbody);

  const link = el("a", t("openModule"));
  link.href = entry + module.path;
  link.target = "_blank";
  link.rel = "noopener";
  const line = el("p");
  line.append(link);
  const content = el("div", undefined, "module");
  content.append(line, table);
  details.append(summary, content);

  module.element = details;
  module.searchText = [module.name, module.path, ...module.fields.flatMap((f) => [f.name, f.label])]
    .join("\n").toLowerCase();
  return details;
}

function applyFilter() {
  const text = $("filter").value.trim().toLowerCase();
  for (const module of modules) module.element.hidden = !module.searchText.includes(text);
}

// Devuelve { spec, entry } o { problem, args } con el mensaje que corresponde.
async function loadSpec(base) {
  let problem = { problem: "errorNotFound", args: [base + SPEC_PATH] };
  for (const candidate of [base, `${base}/index.php`]) {
    const answer = await pageFetch(candidate + SPEC_PATH, { body: true });
    if (answer.error === "TimeoutError") return { problem: "errorTimeout" };
    if (answer.error) return { problem: "errorNetwork" };

    let json = null;
    try {
      json = JSON.parse(answer.text);
    } catch {
      // No es JSON: no es la descripción de la API.
    }
    if (answer.ok && json?.openapi) return { spec: json, entry: candidate };
    // Ragnos responde este 404 a quien no puede ver la descripción de la API.
    if (typeof json?.error === "string" && /openapi/i.test(json.error)) return { problem: "errorDenied" };
    if (answer.status >= 500) problem = { problem: "errorServer", args: [answer.status] };
  }
  return problem;
}

async function explore() {
  const page = await detectBase().catch(() => null);
  if (!page) {
    clearModules();
    showBase(null);
    return;
  }
  detected ??= page;

  let base;
  try {
    base = cleanBase($("base-url").value.trim());
  } catch {
    setStatus("errorUrl");
    return;
  }
  if (new URL(base).origin !== page.origin) {
    setStatus("errorOrigin", page.origin);
    return;
  }

  clearModules();
  setStatus("loading", base);
  const turn = detection;
  const result = await loadSpec(base);
  if (turn !== detection && detected?.origin !== page.origin) return; // la pestaña cambió de sitio
  if (result.problem) {
    setStatus(result.problem, ...(result.args ?? []));
    return;
  }

  if (base === detected.url) localStorage.removeItem(savedKey(detected.url));
  else localStorage.setItem(savedKey(detected.url), base);
  entry = result.entry;
  modules = readModules(result.spec);
  if (!modules.length) {
    setStatus("empty");
    return;
  }
  $("filter").value = "";
  $("docs").href = `${entry}/api/docs`;
  $("modules").replaceChildren(...modules.map(renderModule));
  $("tools").hidden = false;
  setStatus("found", modules.length, result.spec.info?.title ?? "Ragnos");
}

function describeAnswer(answer) {
  if (answer.error) return [t("answerNone"), false];
  if (answer.redirected) {
    const path = new URL(answer.url).pathname;
    return [/\/login\/?$/.test(path) ? t("answerLogin") : t("answerRedirect", path), false];
  }
  if (answer.status === 403) return [t("answerForbidden"), false];
  return [String(answer.status), answer.ok];
}

async function checkPages() {
  const list = modules;
  for (const module of list) {
    module.badge.className = "";
    module.badge.textContent = "";
  }
  let okCount = 0;
  for (const [index, module] of list.entries()) {
    setStatus("checking", index + 1, list.length);
    const answer = await pageFetch(entry + module.path);
    if (modules !== list) return; // la pestaña cambió de página
    const [text, ok] = describeAnswer(answer);
    module.badge.textContent = `${ok ? "✓" : "✗"} ${text}`;
    module.badge.className = `badge ${ok ? "ok" : "bad"}`;
    if (ok) okCount += 1;
  }
  setStatus("checked", okCount, list.length);
}

async function run(task) {
  if (busy) return;
  setBusy(true);
  try {
    await task();
  } catch {
    setStatus("errorPage");
  } finally {
    setBusy(false);
  }
}

for (const node of document.querySelectorAll("[data-i18n]")) node.textContent = t(node.dataset.i18n);
for (const node of document.querySelectorAll("[data-i18n-title]")) node.title = t(node.dataset.i18nTitle);
document.documentElement.lang = t("htmlLang");

const applyTheme = (theme) => document.documentElement.classList.toggle("dark", theme === "dark");
applyTheme(chrome.devtools.panels.themeName);
chrome.devtools.panels.setThemeChangeHandler?.(applyTheme);

$("explore-form").addEventListener("submit", (event) => {
  event.preventDefault();
  run(explore);
});
$("detect").addEventListener("click", () => run(async () => {
  clearModules();
  const base = await detectBase().catch(() => null);
  if (base) localStorage.removeItem(savedKey(base.url));
  showBase(base);
}));
$("check").addEventListener("click", () => run(checkPages));
$("filter").addEventListener("input", applyFilter);

chrome.devtools.network.onNavigated.addListener(onNavigated);

detectBase({ attempts: 15 }).catch(() => null).then((base) => {
  if (detection === 0) showBase(base);
});
