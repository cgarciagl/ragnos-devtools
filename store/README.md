# Publicar Ragnos DevTools en las tiendas

Todo lo de esta carpeta está listo para copiar en el panel de cada tienda. No va dentro del paquete.

## El identificador (ID) y PyroStudio

PyroStudio solo acepta las extensiones cuyo ID autoriza, y **cada tienda asigna el suyo**:

| Copia | ID | Cuándo se conoce |
|---|---|---|
| Chrome Web Store | `ddngcmnjkbaoioajkidjdbkgcafnliga` | Ya, lo asignó la tienda al subir el paquete |
| Cargada desde la carpeta (desarrollo) | `ddngcmnjkbaoioajkidjdbkgcafnliga`, el mismo de Chrome | Ya, por la `key` del `manifest.json`, que es la clave pública de la tienda |
| Microsoft Edge Add-ons | Lo asigna la tienda, distinto al de Chrome | A más tardar al publicar: es la última parte de la dirección de la ficha |

La tienda de Chrome rechaza un primer envío cuyo manifiesto tenga `key`, por eso `build.sh` la quita del paquete.

Como comparten el ID, no se pueden tener en el mismo perfil de Chrome la copia de la tienda y la de desarrollo: usa un perfil para cada una.

## Orden recomendado

1. **Crear las cuentas.** [Chrome Web Store](https://chrome.google.com/webstore/devconsole) pide verificación en dos pasos y un pago único. [Edge](https://partner.microsoft.com/dashboard/microsoftedge) es gratis.
2. **Subir el paquete a Chrome, sin enviarlo a revisión (hecho).** *Add new item*, elegir el ZIP. Anotar el *Item ID* y, en *Package > View public key*, copiar la clave pública.
3. **Poner esa clave pública en `key`** del `manifest.json` (hecho). Así la copia de desarrollo queda con el mismo ID que la tienda.
4. **Autorizar en PyroStudio** el ID de Chrome (`ddngcmnjkbaoioajkidjdbkgcafnliga`) y publicar esa versión de PyroStudio.
5. **Publicar en Chrome (hecho, hoy con la 0.4.1):** [ficha pública](https://chromewebstore.google.com/detail/ragnos-devtools/ddngcmnjkbaoioajkidjdbkgcafnliga).
6. **Subir la 0.4.2 a Chrome** (*Package > Upload new package*): la ayuda en portugués abre la documentación en portugués. En la misma visita, en *Store listing*, elegir cada idioma y pegar en *Description* su texto de abajo: hoy la descripción sale en inglés en todos.
7. **Edge:** enviarla con visibilidad *Hidden*. Una vez aprobada, tomar su ID, autorizarlo en PyroStudio, publicar esa versión y cambiar la visibilidad a *Public*.

Si la extensión sale antes que la versión de PyroStudio que la autoriza, todo funciona menos **Enviar a PyroStudio**, que pide actualizar PyroStudio.

## Paquete

```bash
./store/build.sh     # crea ragnos-devtools-<versión>.zip en la carpeta superior al repositorio
```

El mismo ZIP sirve para las dos tiendas. Antes de cada envío, subir la `version` del `manifest.json`.

## Datos de la ficha

| Campo | Valor |
|---|---|
| Nombre y descripción corta | Salen del paquete, en cada idioma |
| Categoría | *Developer Tools* |
| Idiomas | Español, inglés y portugués |
| Página principal | https://github.com/cgarciagl/ragnos-devtools |
| Ayuda | https://github.com/cgarciagl/ragnos-devtools/issues |
| Política de privacidad | https://ragnos.build/docs/en/herramientas/devtools-privacidad/ |
| Imágenes | `images/<idioma>-1.png` a `-5.png` (1280 × 800), en ese orden |
| Promocionales (opcionales) | `images/promo-440x280.png` y `images/marquee-1400x560.png` |
| Logotipo para Edge | `images/edge-logo-300.png`. Chrome toma el icono del paquete |

### Descripción en español

```text
Ragnos DevTools agrega un panel a las herramientas de desarrollo (F12) para entender qué hace una aplicación creada con el framework Ragnos.

PETICIONES
• Cada petición aparece con su nombre en Ragnos: «Clientes · Guardar» en lugar de una ruta interna.
• Si no se guardó, ves qué campos fallaron y por qué. Si el servidor falló, ves el mensaje, el archivo y la línea.
• «¿Por qué no lo veo?» explica qué grupo o permiso impide abrir un módulo y qué filtros ocultan registros.
• Muestra las consultas SQL que se ejecutaron y su tiempo.

COPIAR PARA LA IA
Prepara un resumen del problema para pegarlo en un asistente, con ? en lugar de los datos. Contraseñas, tokens y cookies no se copian.

CAMPOS Y MÓDULOS
• Elige un campo en el panel Elementos y mira su tipo, sus reglas y la línea donde se declara.
• Lista los módulos de la aplicación y comprueba cuáles puede abrir tu usuario.

ENVIAR A PYROSTUDIO
Abre una consulta en PyroStudio, el administrador de bases de datos, sin ejecutarla. Es opcional y requiere PyroStudio 2.0 o posterior.

QUÉ NECESITAS
Una aplicación hecha con Ragnos. Para ver el SQL, los permisos y las líneas del código se agrega un archivo al proyecto, que solo funciona en desarrollo.

PRIVACIDAD
No recopila ni envía datos, no pide acceso a ningún sitio y su código es público.
```

### Descripción en inglés

```text
Ragnos DevTools adds a panel to the developer tools (F12) to understand what an application built with the Ragnos framework is doing.

REQUESTS
• Every request appears with its Ragnos name: "Customers · Save" instead of an internal route.
• If something was not saved, you see which fields failed and why. If the server failed, you see the message, the file and the line.
• "Why can't I see it?" explains which group or permission blocks a module and which filters hide records.
• It shows the SQL queries that ran and how long they took.

COPY FOR AI
Prepares a summary of the problem to paste into an assistant, with ? instead of the data. Passwords, tokens and cookies are not copied.

FIELDS AND MODULES
• Select a field in the Elements panel to see its type, its rules and the line where it is declared.
• List the application's modules and check which ones your user can open.

SEND TO PYROSTUDIO
Opens a query in PyroStudio, the database manager, without running it. It is optional and requires PyroStudio 2.0 or later.

WHAT YOU NEED
An application built with Ragnos. To see the SQL, the permissions and the lines of code you add one file to the project, which only works in development.

PRIVACY
It does not collect or send data, asks for no access to any site, and its code is public.
```

### Descripción en portugués

```text
O Ragnos DevTools adiciona um painel às ferramentas de desenvolvimento (F12) para entender o que uma aplicação criada com o framework Ragnos está fazendo.

REQUISIÇÕES
• Cada requisição aparece com o nome que tem no Ragnos: “Clientes · Salvar” em vez de uma rota interna.
• Se algo não foi salvo, você vê quais campos falharam e por quê. Se o servidor falhou, vê a mensagem, o arquivo e a linha.
• “Por que não vejo?” explica qual grupo ou permissão impede abrir um módulo e quais filtros ocultam registros.
• Mostra as consultas SQL executadas e o tempo de cada uma.

COPIAR PARA A IA
Prepara um resumo do problema para colar em um assistente, com ? no lugar dos dados. Senhas, tokens e cookies não são copiados.

CAMPOS E MÓDULOS
• Selecione um campo no painel Elementos e veja o tipo, as regras e a linha onde ele é declarado.
• Liste os módulos da aplicação e verifique quais o seu usuário pode abrir.

ENVIAR AO PYROSTUDIO
Abre uma consulta no PyroStudio, o gerenciador de bancos de dados, sem executá-la. É opcional e requer o PyroStudio 2.0 ou posterior.

DO QUE VOCÊ PRECISA
Uma aplicação feita com o Ragnos. Para ver o SQL, as permissões e as linhas do código, você adiciona ao projeto um arquivo que só funciona em desenvolvimento.

PRIVACIDADE
Não coleta nem envia dados, não pede acesso a nenhum site e o seu código é público.
```

## Privacidad (en inglés, para quien revisa)

**Single purpose**

```text
Helps developers inspect and debug web applications built with the Ragnos framework, from a DevTools panel.
```

**nativeMessaging justification**

```text
Used only when the user clicks "Send to PyroStudio" next to a SQL query in the DevTools panel. The query is handed to PyroStudio, a desktop database manager installed by the user (native host com.pyrostudio.bridge), which opens it in an editor tab without running it. Nothing else is sent, and the rest of the extension works without PyroStudio.
```

**Remote code:** *No, I am not using remote code.*

**Data usage.** La extensión no transmite datos, pero sí lee en el equipo las peticiones de la página inspeccionada. Lo prudente es marcar *Website content* y las tres certificaciones: no se venden, no se usan para otro fin y no se usan para evaluar crédito.

## Instrucciones de prueba para quien revisa

```text
The extension is a DevTools panel for applications built with the Ragnos PHP framework, so it needs one running.

1. Requirements: PHP 8.2 or later with the intl, mbstring and sqlite3 extensions.
2. Download https://github.com/cgarciagl/Ragnos/releases/download/latest/ragnos.zip and unzip it. It includes a SQLite demo database.
3. In that folder create a file named .env with these five lines, then run: php spark serve
   CI_ENVIRONMENT = development
   app.baseURL = 'http://localhost:8080/'
   database.default.DBDriver = SQLite3
   database.default.database = ragnos.db
   database.default.DBPrefix =
4. Open http://localhost:8080/admin/login and sign in with user "admin", password "admin".
5. Press F12 and open the "Ragnos" panel. In the Modules tab click Explore and Check pages.
6. Open the Requests tab and use the application: open http://localhost:8080/tienda/lineas, double-click a record, clear the description and save. The request appears with the validation error.
7. "Send to PyroStudio" and the SQL queries are optional: they need the helper file described in https://ragnos.build/docs/en/herramientas/devtools/ and PyroStudio 2.0. Without PyroStudio, the button shows a message explaining what to install.
```

## Fuentes

- [Manifest: key](https://developer.chrome.com/docs/extensions/reference/manifest/key) y [Publicar en Chrome Web Store](https://developer.chrome.com/docs/webstore/publish)
- [Imágenes](https://developer.chrome.com/docs/webstore/images) y [Privacidad](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy)
- [Publicar en Edge](https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/publish-extension) y [Mensajería nativa en Edge](https://learn.microsoft.com/en-us/microsoft-edge/extensions/developer-guide/native-messaging)
