// Pestaña "Peticiones": la lista y el detalle de la petición elegida.
const HELPER_URL = t("helperUrl");
let store = null;
let selected = null;
let drawn = "";
const rows = new WeakMap();

const isProblem = (entry) => Boolean(entry.problem && !entry.problem.minor);

function drawRow(entry) {
  let row = rows.get(entry);
  if (!row) {
    const button = el("button");
    button.type = "button";
    button.addEventListener("click", () => select(entry));
    row = el("li");
    row.append(button);
    rows.set(entry, row);
  }
  const state = isProblem(entry) ? "bad" : entry.problem ? "" : "ok";
  const button = row.firstChild;
  button.setAttribute("aria-current", entry === selected);
  const counts = entry.counts ? ` · ${t("rowCounts", countText(entry.counts))}` : "";
  button.replaceChildren(
    el("span", state === "bad" ? "✗" : state === "ok" ? "✓" : "–", state),
    el("strong", moduleTitle(entry, null, store.basePath)),
    el("span", `${entry.status || "–"} · ${entry.ms} ms${counts} · ${entry.time.toLocaleTimeString()}`, "muted"),
  );
  if (isProblem(entry)) button.append(el("span", problemTitle(entry), "bad"));
  row.hidden = $("only-problems").checked && !isProblem(entry);
  return row;
}

function draw() {
  if (!store) return;
  if (selected && !store.entries.includes(selected)) select(null);
  const list = $("requests");
  const wanted = store.entries.map(drawRow).reverse();
  // Solo se mueve lo que cambió, para no perder el foco del teclado.
  for (const row of [...list.children]) if (!wanted.includes(row)) row.remove();
  wanted.forEach((row, index) => {
    if (list.children[index] !== row) list.insertBefore(row, list.children[index] ?? null);
  });
  const problems = store.entries.filter(isProblem).length;
  $("requests-status").textContent = store.entries.length
    ? t("requestsFound", store.entries.length, problems) : t("requestsEmpty");
  $("tab-requests").textContent = t("tabRequests") + (problems ? ` (${problems} ✗)` : "");
  // La respuesta puede llegar después de haber abierto el detalle.
  if (selected && drawn !== signature(selected)) select(selected);
}

const signature = (entry) => JSON.stringify([entry.problem?.kind, entry.counts]);

function select(entry) {
  selected = entry;
  $("detail").hidden = !entry;
  $("detail").replaceChildren();
  for (const item of store.entries) rows.get(item)?.firstChild.setAttribute("aria-current", item === entry);
  if (!entry) return;
  drawn = signature(entry);
  drawDetail(entry, entry.record ?? null, Boolean(entry.recordId && !entry.record));
  if (entry.recordId && !entry.record) {
    readRecord(entry).then((record) => {
      if (selected === entry) drawDetail(entry, record, false);
    });
  }
}

function part(key, ...content) {
  const block = el("div", undefined, "part");
  block.append(el("h3", t(key)), ...content);
  return block;
}

// Ragnos manda también los valores que tenía el registro: van plegados.
function sentPart(sent) {
  const list = (items) => facts(items.map((item) => [item.name, item.value || t("emptyValue")]));
  const isOld = (item) => item.name.startsWith("Ragnos_value_ant_");
  const old = sent.filter(isOld);
  const block = part("sent", list(sent.filter((item) => !isOld(item))));
  if (old.length) {
    const more = el("details");
    more.append(el("summary", t("oldValues", old.length)), list(old));
    block.append(more);
  }
  return block;
}

function bullets(items) {
  const list = el("ul");
  list.append(...items.map((item) => el("li", item)));
  return list;
}

// Botón que abre la consulta en una pestaña de PyroStudio. Allí no se ejecuta sola.
function pyroButton(query) {
  // Una consulta recortada o con "?" ya no es la original: no se envía.
  if (query.hidden || query.cut) return [el("span", t(query.cut ? "pyroCut" : "pyroHidden"), "muted")];
  const button = el("button", t("pyroSend"), "small");
  button.type = "button";
  button.title = t("pyroSendHint");
  const notice = el("span");
  notice.setAttribute("role", "status");
  button.addEventListener("click", async () => {
    button.disabled = true;
    notice.className = "muted";
    notice.textContent = t("pyroSending");
    const key = await chrome.runtime.sendMessage({ type: "pyrostudio", sql: query.sql }).catch(() => "pyroFailed");
    // Si la recibió, su ventana pasa al frente: no hace falta avisar.
    notice.className = "bad";
    notice.textContent = key === "" ? "" : t(key ?? "pyroFailed");
    button.disabled = false;
  });
  return [button, notice];
}

function queryList(queries) {
  const list = el("ol", undefined, "queries");
  for (const query of queries) {
    const head = el("div", undefined, "tools");
    head.append(
      el("span", [`${query.ms} ms`, query.at, query.failed && t("failed")].filter(Boolean).join(" · "), query.failed ? "bad" : "muted"),
      ...pyroButton(query),
    );
    const item = el("li");
    item.append(head, el("pre", query.sql));
    list.append(item);
  }
  return list;
}

// "/x/%E0" no se puede decodificar: se muestra tal como llegó.
function readablePath(path) {
  try {
    return decodeURI(path);
  } catch {
    return path;
  }
}

function drawDetail(entry, record, loading) {
  const { basePath } = store;
  const { problem } = entry;
  const copy = el("button", t("copyForAi"), "primary");
  copy.type = "button";
  copy.title = t("copyForAiHint");
  const copied = el("span", "", "muted");
  copied.setAttribute("role", "status");
  copy.addEventListener("click", () => {
    const done = copyText(aiReport(entry, record, { basePath, includeData: $("include-data").checked }));
    copied.textContent = t(done ? "copied" : "copyFailed");
    copy.focus();
  });
  copy.disabled = loading;
  const head = el("div", undefined, "tools");
  head.append(el("h2", moduleTitle(entry, record, basePath)), copy, copied);

  const parts = [head, facts([
    [t("request"), el("code", `${entry.method} ${readablePath(entry.path)}`)],
    [t("answer"), `${entry.status || "–"} · ${entry.ms} ms`],
    [t("group"), record?.group],
    [t("sourceFile"), record?.file && el("code", record.file)],
    [t("table"), record?.dataset?.table && el("code", record.dataset.table)],
  ])];

  if (problem) {
    const block = part("whatHappened", el("p", problemTitle(entry), problem.minor ? "" : "bad"));
    if (problem.fields?.length) block.append(facts(problem.fields.map((item) => [item.name, item.text])));
    if (problem.message) block.append(el("pre", problem.message));
    if (problem.at) block.append(facts([[t("where"), el("code", problem.at)], [t("yourCode"), problem.from && el("code", problem.from)]]));
    parts.push(block);
  }
  const notes = accessNotes(entry, record);
  if (notes.length) parts.push(part(accessTitle(entry), bullets(notes)));
  if (entry.sent.length) parts.push(sentPart(entry.sent));

  if (record) {
    const own = record.queries.filter((query) => !isInternal(query, record));
    const internal = record.queries.filter((query) => isInternal(query, record));
    const block = part("queries", own.length ? queryList(own) : el("p", t("noQueries"), "muted"));
    if (internal.length) {
      const more = el("details");
      more.append(el("summary", t("internalQueries", internal.length)), queryList(internal));
      block.append(more);
    }
    if (record.queryCount > record.queries.length) block.append(el("p", t("moreQueries", record.queries.length, record.queryCount), "muted"));
    parts.push(block);
  } else if (loading) {
    parts.push(el("p", t("loadingRecord"), "muted"));
  } else {
    parts.push(helperHint(entry));
  }
  $("detail").replaceChildren(...parts);
}

function helperHint(entry) {
  const hint = el("p", `${t(entry.recordId ? "recordGone" : "helperMissing")} `, "muted");
  if (!entry.recordId) {
    const link = el("a", t("helperLink"));
    link.href = HELPER_URL;
    link.target = "_blank";
    link.rel = "noopener";
    hint.append(link);
  }
  return hint;
}

// La llama devtools.js cuando el panel se muestra.
function useStore(shared) {
  store = shared;
  store.listeners.add(draw);
  draw();
}

$("clear").addEventListener("click", () => store?.clear());
$("only-problems").addEventListener("change", draw);
$("requests-status").textContent = t("requestsEmpty");
