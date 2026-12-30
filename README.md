# Ragnos DevTools

[Español](#español) · [English](#english)

![Panel Ragnos / Ragnos panel](docs/panel.jpg)

## Español

Extensión de Chrome (Manifest V3) que agrega un panel **Ragnos** a DevTools para explorar aplicaciones [Ragnos](https://github.com/cgarciagl/Ragnos): sus módulos, los campos de cada uno y qué páginas puede abrir tu usuario.

### Instalación

1. Clona el repositorio: `git clone https://github.com/cgarciagl/ragnos-devtools.git` (o **Code → Download ZIP** y descomprímelo).
2. Abre `chrome://extensions` y activa el **Modo de desarrollador**.
3. Pulsa **Cargar descomprimida** y elige la carpeta `ragnos-devtools`.
4. Abre tu aplicación, pulsa F12 y elige la pestaña **Ragnos**. Si DevTools ya estaba abierto, ciérralo y ábrelo de nuevo.

### Uso

1. **Explorar** lee los módulos y campos de `/api/openapi.json`. La URL base sale de la pestaña abierta; si la corriges, se recuerda.
2. **Filtrar** busca por módulo, ruta, campo o etiqueta.
3. **Comprobar páginas** pide cada módulo con tu sesión y muestra si responde, si falta permiso o si pide iniciar sesión.

Solo aparecen los controladores registrados en `$Ragnos_openapi_controllers` (`app/Config/RagnosConfig.php`). En producción hace falta una sesión de administrador. La [guía completa](https://ragnos.build/docs/herramientas/devtools/) explica cada mensaje.

### Permisos y privacidad

- No pide permiso sobre ningún sitio: las consultas las hace la propia página, con la sesión que ya tienes en ella.
- Solo consulta cuando pulsas un botón, y siempre para leer. No envía datos a terceros.

### Idiomas

Español, inglés y portugués, según el idioma de Chrome (inglés en los demás). Los textos están en `_locales/<idioma>/messages.json`; para agregar un idioma, copia una carpeta y tradúcela.

### Licencia

[MIT](LICENSE).

## English

Chrome extension (Manifest V3) that adds a **Ragnos** panel to DevTools for exploring [Ragnos](https://github.com/cgarciagl/Ragnos) applications: their modules, the fields of each one and which pages your user can open.

### Installation

1. Clone the repository: `git clone https://github.com/cgarciagl/ragnos-devtools.git` (or **Code → Download ZIP** and unzip it).
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the `ragnos-devtools` folder.
4. Open your application, press F12 and choose the **Ragnos** tab. If DevTools was already open, close and reopen it.

### Usage

1. **Explore** reads the modules and fields from `/api/openapi.json`. The base URL comes from the open tab; if you correct it, it is remembered.
2. **Filter** searches by module, path, field or label.
3. **Check pages** requests each module with your session and shows whether it answers, lacks permission or asks to sign in.

Only the controllers registered in `$Ragnos_openapi_controllers` (`app/Config/RagnosConfig.php`) appear. In production an administrator session is required. The [full guide](https://ragnos.build/docs/en/herramientas/devtools/) explains every message.

### Permissions and privacy

- It asks for no permission on any site: the requests are made by the page itself, with the session you already have there.
- It only sends requests when you click a button, and always to read. It sends no data to third parties.

### Languages

Spanish, English and Portuguese, following Chrome's language (English for the rest). The texts are in `_locales/<language>/messages.json`; to add a language, copy a folder and translate it.

### License

[MIT](LICENSE).
