// Lo común a las páginas de la extensión: textos, tema y creación de elementos.
const $ = (id) => document.getElementById(id);
const t = (key, ...args) => chrome.i18n.getMessage(key, args.map(String)) || key;

function el(tag, text, className) {
  const node = document.createElement(tag);
  // textContent: lo que responde el servidor nunca se interpreta como HTML.
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

// Lista "término: valor". Omite lo que no tiene valor.
function facts(items) {
  const list = el("dl");
  for (const [name, value] of items) {
    if (value === null || value === undefined || value === "") continue;
    const description = el("dd");
    description.append(value);
    list.append(el("dt", name), description);
  }
  return list;
}

function copyText(text) {
  const area = el("textarea");
  area.value = text;
  document.body.append(area);
  area.select();
  const done = document.execCommand("copy");
  area.remove();
  return done;
}

for (const node of document.querySelectorAll("[data-i18n]")) node.textContent = t(node.dataset.i18n);
for (const node of document.querySelectorAll("[data-i18n-title]")) node.title = t(node.dataset.i18nTitle);
for (const node of document.querySelectorAll("[data-i18n-label]")) node.setAttribute("aria-label", t(node.dataset.i18nLabel));
document.documentElement.lang = t("htmlLang");

const applyTheme = (theme) => document.documentElement.classList.toggle("dark", theme === "dark");
applyTheme(chrome.devtools.panels.themeName);
chrome.devtools.panels.setThemeChangeHandler?.(applyTheme);
