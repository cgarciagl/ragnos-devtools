// Entrega consultas a PyroStudio por mensajería nativa. Las páginas de DevTools no
// pueden llamar a sendNativeMessage(): le pasan el SQL a este service worker.
const HOST = "com.pyrostudio.bridge";
const MAX_BYTES = 5 * 1024 * 1024;

// Espacios especiales → normales, y todo salto de línea → \n. Los saltos se conservan:
// sin ellos, un comentario "--" se llevaría lo que sigue, como el WHERE de un DELETE.
function cleanSql(sql) {
  return sql
    .replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, " ")
    .replace(/[\u200B\u2060\uFEFF]/g, "")
    .replace(/\r\n|[\r\u2028\u2029]/g, "\n");
}

// Devuelve la clave del mensaje que debe ver la persona, o "" si PyroStudio la recibió.
async function sendToPyroStudio(text) {
  const message = { type: "query", sql: cleanSql(String(text ?? "")) };
  if (message.sql.trim() === "") return "pyroEmpty";
  if (new TextEncoder().encode(JSON.stringify(message)).length > MAX_BYTES) return "pyroTooLarge";
  try {
    // PyroStudio se abre si estaba cerrado: la respuesta puede tardar 30 segundos.
    const answer = await chrome.runtime.sendNativeMessage(HOST, message);
    if (answer?.ok === true) return "";
    return { not_opened: "pyroNotOpened", too_large: "pyroTooLarge" }[answer?.error] ?? "pyroFailed";
  } catch (error) {
    if (/host not found/i.test(error.message)) return "pyroNotFound";
    if (/forbidden/i.test(error.message)) return "pyroForbidden";
    return "pyroFailed";
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id || message?.type !== "pyrostudio") return false;
  sendToPyroStudio(message.sql).then(sendResponse);
  return true; // la respuesta llega después
});
