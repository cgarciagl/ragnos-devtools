# Ragnos DevTools

[Español](#español) · [English](#english)

![Panel Ragnos / Ragnos panel](docs/panel.jpg)

## Español

Extensión de Chrome y Edge (Manifest V3) que agrega un panel **Ragnos** a DevTools para explorar aplicaciones [Ragnos](https://github.com/cgarciagl/Ragnos): sus módulos y campos, y cada petición que hace la página: qué se envió, qué falló, qué permisos se aplicaron y qué consultas SQL se ejecutaron.

### Instalación

1. Abre [Ragnos DevTools en la Chrome Web Store](https://chromewebstore.google.com/detail/ragnos-devtools/ddngcmnjkbaoioajkidjdbkgcafnliga) y pulsa **Añadir a Chrome**.
2. Abre tu aplicación, pulsa F12 y elige la pestaña **Ragnos**. Si DevTools ya estaba abierto, ciérralo y ábrelo de nuevo.

En Edge se instala desde esa misma página: pulsa antes **Permitir extensiones de otras tiendas** en el aviso que muestra el navegador.

Para trabajar en el código de la extensión, clona este repositorio, activa el **Modo de desarrollador** en `chrome://extensions` y usa **Cargar descomprimida**. Quita antes la de la tienda, o usa otro perfil: las dos copias tienen el mismo identificador.

### Pestaña Módulos

1. **Explorar** lee los módulos y campos de `/api/openapi.json`. La URL base sale de la pestaña abierta; si la corriges, se recuerda.
2. **Filtrar** busca por módulo, ruta, campo o etiqueta.
3. **Comprobar páginas** pide cada módulo con tu sesión y muestra si responde, si falta permiso o si pide iniciar sesión.

Solo aparecen los controladores registrados en `$Ragnos_openapi_controllers` (`app/Config/RagnosConfig.php`). En producción hace falta una sesión de administrador. La [guía completa](https://ragnos.build/docs/herramientas/devtools/) explica cada mensaje.

### Pestaña Peticiones

Usa tu aplicación con DevTools abierto y verás cada petición con su nombre en Ragnos: «Clientes · Guardar» en lugar de `formProcess`. Al elegir una:

- **Qué pasó**: los campos que no pasaron la validación, o el error 500 con su mensaje y la línea.
- **¿Por qué no lo veo?**: el grupo del usuario, lo que `setPermissions()` y `checkUserInGroup()` le permiten, y si `_filters()` o una búsqueda ocultan registros.
- **Consultas SQL**: las que hizo Ragnos, con su tiempo. **Enviar a PyroStudio** abre una en [PyroStudio](https://github.com/cgarciagl/PyroStudio) 2.0 o posterior, sin ejecutarla; actívalo en **Configuración > Editor SQL > Recibir consultas del navegador**.
- **Copiar para la IA**: un resumen para pegar en un asistente, con `?` en lugar de los datos. Contraseñas, tokens y cookies nunca se copian, aunque marques **Incluir datos al copiar**.

En el panel **Elementos**, la ficha **Ragnos** muestra el campo elegido: tipo, reglas, último error y la línea donde se declara.

### Archivo ayudante (opcional)

Las consultas SQL, los permisos y las líneas del código no viajan en las respuestas. Para verlos, copia [`helper/RagnosDevtools.php`](helper/RagnosDevtools.php) a `app/Config/` de tu proyecto y agrega al final de `app/Config/Events.php`:

```php
if (ENVIRONMENT === 'development') {
    require_once __DIR__ . '/RagnosDevtools.php';
}
```

No hace nada en producción, en la consola ni para visitantes de internet. Cada anotación solo la puede leer la sesión que la creó, se borra al cabo de una hora y no contiene lo enviado en los formularios. En las consultas que mencionan contraseñas o tokens, los valores aparecen como `?`.

### Permisos y privacidad

- El único permiso es `nativeMessaging`, para **Enviar a PyroStudio**. No pide acceso a ningún sitio: las consultas las hace la propia página, con la sesión que ya tienes en ella.
- La pestaña **Peticiones** lee lo que DevTools ya registró. La extensión solo consulta por su cuenta al pulsar un botón o al abrir el detalle de una petición o de un campo, y siempre para leer.
- Todo queda en la memoria de DevTools y se pierde al cerrarlo. No envía datos a terceros. [Política de privacidad](https://ragnos.build/docs/herramientas/devtools-privacidad/).

### Idiomas

Español, inglés y portugués, según el idioma de Chrome (inglés en los demás). Los textos están en `_locales/<idioma>/messages.json`; para agregar un idioma, copia una carpeta y tradúcela.

### Licencia

[MIT](LICENSE).

## English

Chrome and Edge extension (Manifest V3) that adds a **Ragnos** panel to DevTools for exploring [Ragnos](https://github.com/cgarciagl/Ragnos) applications: their modules and fields, and every request the page makes: what was sent, what failed, which permissions applied and which SQL queries ran.

### Installation

1. Open [Ragnos DevTools in the Chrome Web Store](https://chromewebstore.google.com/detail/ragnos-devtools/ddngcmnjkbaoioajkidjdbkgcafnliga) and click **Add to Chrome**.
2. Open your application, press F12 and choose the **Ragnos** tab. If DevTools was already open, close and reopen it.

In Edge you install it from that same page: first click **Allow extensions from other stores** in the notice the browser shows.

To work on the extension's code, clone this repository, turn on **Developer mode** in `chrome://extensions` and use **Load unpacked**. Remove the store copy first, or use another profile: both copies have the same identifier.

### Modules tab

1. **Explore** reads the modules and fields from `/api/openapi.json`. The base URL comes from the open tab; if you correct it, it is remembered.
2. **Filter** searches by module, path, field or label.
3. **Check pages** requests each module with your session and shows whether it answers, lacks permission or asks to sign in.

Only the controllers registered in `$Ragnos_openapi_controllers` (`app/Config/RagnosConfig.php`) appear. In production an administrator session is required. The [full guide](https://ragnos.build/docs/en/herramientas/devtools/) explains every message.

### Requests tab

Use your application with DevTools open and you will see every request with its Ragnos name: "Clientes · Save" instead of `formProcess`. When you select one:

- **What happened**: the fields that failed validation, or the 500 error with its message and line.
- **Why can't I see it?**: the user's group, what `setPermissions()` and `checkUserInGroup()` allow, and whether `_filters()` or a search hides records.
- **SQL queries**: the ones Ragnos ran, with their time. **Send to PyroStudio** opens one in [PyroStudio](https://github.com/cgarciagl/PyroStudio) 2.0 or later, without running it; turn it on in **Settings > SQL Editor > Receive queries from the browser**.
- **Copy for AI**: a summary to paste into an assistant, with `?` instead of the data. Passwords, tokens and cookies are never copied, even if you check **Include data when copying**.

In the **Elements** panel, the **Ragnos** sidebar shows the selected field: type, rules, last error and the line where it is declared.

### Helper file (optional)

SQL queries, permissions and code lines do not travel in the responses. To see them, copy [`helper/RagnosDevtools.php`](helper/RagnosDevtools.php) to `app/Config/` in your project and add at the end of `app/Config/Events.php`:

```php
if (ENVIRONMENT === 'development') {
    require_once __DIR__ . '/RagnosDevtools.php';
}
```

It does nothing in production, on the command line or for visitors from the internet. Each record can only be read by the session that created it, is deleted after one hour and does not contain what was sent in forms. In queries that mention passwords or tokens, the values appear as `?`.

### Permissions and privacy

- The only permission is `nativeMessaging`, for **Send to PyroStudio**. It asks for no access to any site: the requests are made by the page itself, with the session you already have there.
- The **Requests** tab reads what DevTools already recorded. The extension only sends requests of its own when you click a button or open the details of a request or field, and always to read.
- Everything stays in DevTools' memory and is lost when you close it. It sends no data to third parties. [Privacy policy](https://ragnos.build/docs/en/herramientas/devtools-privacidad/).

### Languages

Spanish, English and Portuguese, following Chrome's language (English for the rest). The texts are in `_locales/<language>/messages.json`; to add a language, copy a folder and translate it.

### License

[MIT](LICENSE).
