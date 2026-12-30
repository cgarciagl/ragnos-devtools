# Ragnos DevTools

[Español](#español) · [English](#english)

## Español

Extensión de Chrome (Manifest V3) que agrega un panel **Ragnos** a DevTools para explorar proyectos [Ragnos](https://github.com/cgarciagl/Ragnos) / CodeIgniter 4.

### Instalación

1. Clona el repositorio: `git clone https://github.com/cgarciagl/ragnos-devtools.git`
2. Abre `chrome://extensions`.
3. Activa el **Modo desarrollador**.
4. Pulsa **Cargar descomprimida** y elige la carpeta `ragnos-devtools`.
5. Abre DevTools (F12) y busca la pestaña **Ragnos**. Si DevTools ya estaba abierto, ciérralo y ábrelo de nuevo.

### Uso

Escribe la URL base de tu proyecto (por defecto `http://localhost:8080`) y pulsa **Probar rutas**. El panel consulta estas rutas y muestra estado, tipo de contenido, tiempo y respuesta:

- `/ragnos/meta`
- `/api/ragnos/routes`
- `/dataset`

Son rutas **candidatas**: Ragnos no las incluye por defecto, así que un `404` es normal si tu proyecto no las define. Puedes cambiarlas en `CANDIDATE_PATHS`, dentro de `panel.js`.

### Permisos y privacidad

- Las peticiones usan `credentials: "include"`, es decir, envían las cookies de tu sesión en el sitio indicado. Prueba solo servidores de confianza.
- El acceso a `https://*/*` permite probar cualquier servidor HTTPS. Por HTTP solo se admiten `localhost` y `127.0.0.1`.
- La extensión solo hace peticiones cuando pulsas el botón y no envía datos a terceros.

## English

Chrome extension (Manifest V3) that adds a **Ragnos** panel to DevTools for exploring [Ragnos](https://github.com/cgarciagl/Ragnos) / CodeIgniter 4 projects.

### Installation

1. Clone the repository: `git clone https://github.com/cgarciagl/ragnos-devtools.git`
2. Open `chrome://extensions`.
3. Turn on **Developer mode**.
4. Click **Load unpacked** and select the `ragnos-devtools` folder.
5. Open DevTools (F12) and look for the **Ragnos** tab. If DevTools was already open, close and reopen it.

### Usage

Enter your project's base URL (default `http://localhost:8080`) and click **Probar rutas** (Probe routes). The panel requests these routes and shows the status, content type, timing and response:

- `/ragnos/meta`
- `/api/ragnos/routes`
- `/dataset`

These are **candidate** routes: Ragnos does not ship them by default, so a `404` is expected unless your project defines them. You can change them in `CANDIDATE_PATHS` in `panel.js`.

### Permissions and privacy

- Requests use `credentials: "include"`, so they send your session cookies for the target site. Only probe servers you trust.
- `https://*/*` access allows probing any HTTPS server. Over HTTP, only `localhost` and `127.0.0.1` are allowed.
- The extension only makes requests when you click the button, and sends no data to third parties.
