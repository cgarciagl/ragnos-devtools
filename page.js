// Todo lo que toca la página inspeccionada pasa por aquí. Las peticiones las hace
// la propia página (inspectedWindow.eval), así que usan su sesión y la extensión
// no necesita permisos sobre ningún sitio.
const STORE = "__ragnosDevtools";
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
      headers: { Accept: "text/html, application/json;q=0.9, */*;q=0.8" },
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
