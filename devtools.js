// Esta página vive mientras DevTools está abierto: anota las peticiones aunque
// el panel todavía no se haya abierto y las comparte con el panel y la ficha.
const MAX_ENTRIES = 200;
const MAX_BODY = 2_000_000;

const store = {
  entries: [],
  basePath: "",
  listeners: new Set(),
  notify() {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch {
        this.listeners.delete(listener); // la ventana que escuchaba ya se cerró
      }
    }
  },
  clear() {
    this.entries.length = 0;
    this.notify();
  },
};
let origin = null;

function useSite(newOrigin) {
  if (newOrigin === origin) return;
  origin = newOrigin;
  store.entries = store.entries.filter((entry) => entry.origin === origin);
  store.notify();
}

async function readBase(attempts) {
  const base = await detectBase({ attempts }).catch(() => null);
  if (!base) return;
  useSite(base.origin);
  store.basePath = new URL(base.url).pathname.replace(/\/$/, "");
  store.notify();
}

chrome.devtools.network.onNavigated.addListener((url) => {
  useSite(URL.canParse(url) ? new URL(url).origin : null);
  readBase(15);
});

chrome.devtools.network.onRequestFinished.addListener((har) => {
  const entry = readRequest(har, origin);
  if (!entry) return;
  store.entries.push(entry);
  if (store.entries.length > MAX_ENTRIES) store.entries.shift();
  // El contenido de una página que cargó bien no hace falta.
  const wanted = entry.status >= 500 || (entry.type !== "document" && entry.status > 0);
  if (!wanted || har.response.content?.size > MAX_BODY) {
    readAnswer(entry, "");
    store.notify();
    return;
  }
  har.getContent((body) => {
    readAnswer(entry, body ?? "");
    store.notify();
  });
});

readBase(15);

function share(view) {
  view.onShown.addListener((page) => {
    page.useStore?.(store);
  });
}

chrome.devtools.panels.create("Ragnos", "icons/icon32.png", "panel.html", share);
chrome.devtools.panels.elements.createSidebarPane("Ragnos", (pane) => {
  pane.setPage("field.html");
  share(pane);
});
