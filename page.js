// Todo lo que toca la página inspeccionada pasa por aquí. Las peticiones las hace
// la propia página (inspectedWindow.eval), así que usan su sesión y la extensión
// no necesita permisos sobre ningún sitio.
const STORE = "__ragnosDevtools";
// Con esta cabecera el panel reconoce sus propias consultas y no las lista.
const EXTENSION_HEADER = "x-ragnos-devtools-panel";
const TIMEOUT_MS = 10000;
const POLL_MS = 100;
let nextRequestId = 0;

function evalInPage(expression) {
  return new Promise((resolve, reject) => {
    chrome.devtools.inspectedWindow.eval(expression, (result, failure) => {
      if (failure?.isError || failure?.isException) reject(new Error("eval"));
      else resolve(result);
    });
  });
}

// Ragnos escribe <base href="base_url()">: de ahí sale la subcarpeta, si la hay.
// Se conserva el origen de la pestaña porque la página solo puede consultarse a sí misma.
// Justo después de navegar la página aún no se puede leer: por eso se reintenta.
async function detectBase({ attempts = 1 } = {}) {
  for (let attempt = 1; ; attempt += 1) {
    const page = await evalInPage(`(() => {
      const base = document.querySelector("base[href]");
      return {
        origin: location.origin,
        protocol: location.protocol,
        path: base && new URL(base.href).pathname,
        loading: !base && document.readyState === "loading",
      };
    })()`).catch(() => null);
    const readable = /^https?:$/.test(page?.protocol ?? "");
    if (readable && (!page.loading || attempt >= attempts)) {
      return { origin: page.origin, url: cleanBase(page.origin + (page.path ?? "")), declared: page.path !== null };
    }
    if (attempt >= attempts) throw new Error("page");
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
}

function cleanBase(value) {
  const url = new URL(value);
  return url.origin + url.pathname.replace(/\/+$/, "").replace(/\/index\.php$/, "");
}

// eval() no espera promesas: la página guarda el resultado y aquí se consulta.
async function pageFetch(url, { body = false } = {}) {
  const id = `r${++nextRequestId}`;
  // "text/html" primero: si JSON fuera el preferido, Ragnos lo tomaría como una
  // llamada de API y exigiría token en lugar de usar la sesión.
  await evalInPage(`(() => {
    const store = window.${STORE} ??= {};
    fetch(${JSON.stringify(url)}, {
      credentials: "same-origin",
      headers: { Accept: "text/html, application/json;q=0.9, */*;q=0.8", "${EXTENSION_HEADER}": "1" },
      signal: AbortSignal.timeout(${TIMEOUT_MS}),
    }).then(async (response) => {
      const text = ${body} ? await response.text() : (response.body?.cancel(), "");
      store.${id} = { status: response.status, ok: response.ok, redirected: response.redirected, url: response.url, text };
    }).catch((error) => { store.${id} = { error: error.name }; });
    return true;
  })()`);

  const deadline = Date.now() + TIMEOUT_MS + 2000;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    const answer = await evalInPage(`(() => {
      const store = window.${STORE};
      if (!store) return { error: "navigated" };
      const answer = store.${id};
      delete store.${id};
      return answer ?? null;
    })()`);
    if (answer) return answer;
  }
  return { error: "TimeoutError" };
}

// Lo que anotó el archivo ayudante sobre una petición, o null si ya no está.
async function readRecord(entry) {
  if (!entry.recordId) return null;
  if (entry.record) return entry.record;
  const url = `${entry.origin}${entry.path}?ragnos_devtools=${entry.recordId}`;
  // La anotación se escribe al terminar la petición: puede tardar un instante.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const answer = await pageFetch(url, { body: true }).catch(() => ({ error: "eval" }));
    try {
      entry.record = JSON.parse(answer.text).ragnosDevtools;
    } catch {
      // La página navegó o respondió otra cosa.
    }
    if (entry.record) return entry.record;
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  return null;
}
