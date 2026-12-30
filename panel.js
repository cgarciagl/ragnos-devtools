const CANDIDATE_PATHS = ["/ragnos/meta", "/api/ragnos/routes", "/dataset"];
const TIMEOUT_MS = 10000;
const MAX_BODY_CHARS = 100000;

const form = document.getElementById("probe-form");
const baseUrlInput = document.getElementById("base-url");
const probeButton = document.getElementById("probe");
const statusElement = document.getElementById("status");
const resultsElement = document.getElementById("results");

// Conserva subdirectorios: http://localhost/app + /dataset -> http://localhost/app/dataset
function parseBaseUrl(value) {
  const url = new URL(value.trim());
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("La URL debe usar http o https.");
  }
  return url.origin + url.pathname.replace(/\/+$/, "");
}

function formatBody(text) {
  let body = text;
  try {
    body = JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    // No es JSON: se muestra tal cual.
  }
  return body.length > MAX_BODY_CHARS
    ? `${body.slice(0, MAX_BODY_CHARS)}\n… (respuesta recortada)`
    : body;
}

async function probe(url) {
  const startedAt = performance.now();
  try {
    const response = await fetch(url, {
      credentials: "include",
      headers: { Accept: "application/json, text/html;q=0.9, */*;q=0.8" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = await response.text();
    return {
      url,
      ok: response.ok,
      label: `${response.status} ${response.statusText}`.trim(),
      // Una redirección al login también responde 200: conviene hacerla visible.
      redirectedTo: response.redirected ? response.url : null,
      type: response.headers.get("content-type") ?? "sin content-type",
      ms: Math.round(performance.now() - startedAt),
      body: formatBody(body),
    };
  } catch (error) {
    return {
      url,
      ok: false,
      label: error.name === "TimeoutError" ? "Tiempo agotado" : "Sin conexión",
      redirectedTo: null,
      type: null,
      ms: Math.round(performance.now() - startedAt),
      body: String(error),
    };
  }
}

// Usa textContent: las respuestas del servidor nunca se interpretan como HTML.
function renderResult(result) {
  const details = document.createElement("details");
  const summary = document.createElement("summary");
  const pre = document.createElement("pre");

  summary.textContent = [
    `${result.ok ? "✅" : "❌"} ${result.label}`,
    result.url,
    result.redirectedTo && `redirige a ${result.redirectedTo}`,
    result.type,
    `${result.ms} ms`,
  ].filter(Boolean).join(" · ");
  pre.textContent = result.body || "(respuesta vacía)";

  details.append(summary, pre);
  resultsElement.append(details);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  let baseUrl;
  try {
    baseUrl = parseBaseUrl(baseUrlInput.value);
  } catch (error) {
    statusElement.textContent = `URL no válida: ${error.message}`;
    return;
  }

  probeButton.disabled = true;
  resultsElement.replaceChildren();
  statusElement.textContent = `Probando ${CANDIDATE_PATHS.length} rutas en ${baseUrl}…`;

  try {
    const results = await Promise.all(CANDIDATE_PATHS.map((path) => probe(baseUrl + path)));
    results.forEach(renderResult);
    const okCount = results.filter((result) => result.ok).length;
    statusElement.textContent = `${okCount} de ${results.length} rutas respondieron correctamente.`;
  } finally {
    probeButton.disabled = false;
  }
});
