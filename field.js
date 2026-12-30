// Ficha "Ragnos" del panel Elementos: qué campo del dataset es el elemento elegido.
let store = null;
let turn = 0;
let shown = null;

// $0 es el elemento elegido en Elementos. No se lee el valor del campo.
const READ_SELECTION = `(() => {
  const node = $0;
  if (!node?.closest) return null;
  const named = "input[name], select[name], textarea[name]";
  const near = (root) => root?.querySelector('[data-valueant][name]') ?? root?.querySelector(named);
  const input = node.matches(named) ? node
    : node.control ?? near(node.closest('[id^="group_"], .form-floating, .form-group, .mb-3'));
  if (!input?.name) return null;
  // Ragnos nombra sus contenedores con la clase del dataset: "Clientes6b3499456bd33_Form".
  const datasets = [];
  for (let parent = input.parentElement; parent; parent = parent.parentElement) {
    const name = parent.id.match(/^(\\w+?)[0-9a-f]{13}(?:_|$)/)?.[1];
    if (name) datasets.push(name.toLowerCase());
  }
  return {
    name: input.name, datasets,
    label: (input.labels?.[0]?.textContent ?? input.getAttribute("aria-label") ?? "").trim(),
    type: input.type, required: input.required, blocked: input.disabled || input.readOnly,
  };
})()`;

const belongs = (field, entry) =>
  field.datasets.includes(locate(entry, store.basePath).module.split("/").pop().toLowerCase());

// La anotación más reciente que conoce el campo.
async function findRecord(field) {
  let tries = 0;
  for (const entry of store.entries.toReversed()) {
    if (!entry.recordId || !belongs(field, entry)) continue;
    if (++tries > 6) break;
    const record = await readRecord(entry);
    if (record?.dataset?.fields?.[field.name]) return record;
  }
  return null;
}

function lastError(field) {
  for (const entry of store.entries.toReversed()) {
    if (locate(entry, store.basePath).action !== "actSave" || !belongs(field, entry)) continue;
    return entry.problem?.fields?.find((item) => item.name === field.name)?.text ?? null;
  }
  return null;
}

async function draw() {
  if (!store) return;
  const mine = ++turn;
  const field = await evalInPage(READ_SELECTION).catch(() => null);
  if (mine !== turn) return;
  if (!field) {
    shown = null;
    $("field").replaceChildren(el("p", t("fieldNone"), "muted"));
    return;
  }
  const record = await findRecord(field);
  if (mine !== turn) return;
  const known = record?.dataset.fields[field.name];
  const error = lastError(field);
  const state = JSON.stringify([field, known, error]);
  if (state === shown) return;
  shown = state;

  const code = (text) => text && el("code", text);
  const parts = [facts([
    [t("colField"), code(field.name)],
    [t("colLabel"), known?.label || field.label],
    [t("colType"), known?.type ?? field.type],
    [t("rules"), code(known?.rules)],
    [t("colRequired"), field.required || /\brequired\b/.test(known?.rules ?? "") ? t("yes") : ""],
    [t("blocked"), field.blocked ? t("yes") : ""],
    [t("lastError"), error && el("span", error, "bad")],
    [t("declaredAt"), code(known?.at)],
    [t("colModule"), record?.dataset.title],
    [t("table"), code(record?.dataset.table)],
  ])];
  if (!record) {
    const hint = el("p", `${t("fieldNoRecord")} `, "muted");
    const link = el("a", t("helperLink"));
    link.href = t("helperUrl");
    link.target = "_blank";
    link.rel = "noopener";
    hint.append(link);
    parts.push(hint);
  }
  $("field").replaceChildren(...parts);
}

// La llama devtools.js cuando la ficha se muestra.
function useStore(shared) {
  store = shared;
  store.listeners.add(draw);
  draw();
}

chrome.devtools.panels.elements.onSelectionChanged.addListener(draw);
