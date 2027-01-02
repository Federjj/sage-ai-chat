# SAGE AI

Chat de acompañamiento emocional para estudiantes universitarios latinoamericanos, con una web en React y un backend en FastAPI.

**Estado:** prototipo, desarrollado entre el 25 de marzo y el 4 de abril de 2026. No es un servicio de atención psicológica.

<p>
  <img alt="React 18" src="https://img.shields.io/badge/React_18-2f7d63?style=flat-square&logo=react&logoColor=white">
  <img alt="Redux Toolkit" src="https://img.shields.io/badge/Redux_Toolkit-2f7d63?style=flat-square&logo=redux&logoColor=white">
  <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind_CSS-2f7d63?style=flat-square&logo=tailwindcss&logoColor=white">
  <img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-2f7d63?style=flat-square&logo=fastapi&logoColor=white">
  <img alt="Socket.IO" src="https://img.shields.io/badge/Socket.IO-2f7d63?style=flat-square&logo=socketdotio&logoColor=white">
  <img alt="Firebase" src="https://img.shields.io/badge/Firebase-2f7d63?style=flat-square&logo=firebase&logoColor=white">
  <img alt="Redis" src="https://img.shields.io/badge/Redis-2f7d63?style=flat-square&logo=redis&logoColor=white">
</p>

<p align="center">
  <img src="docs/capturas/portada.jpg" alt="SAGE AI en escritorio y en celular: lista de conversaciones y un chat abierto">
</p>

## Qué hace

- **Chat en tiempo real** por Socket.IO. La respuesta la genera `gpt-4o-mini` y llega partida en varias burbujas, una tras otra, con indicador de escritura y sonidos generados en el navegador.
- **Tono propio.** Las instrucciones del modelo le piden hablar como un compañero de universidad, con frases cortas, y sugerir apoyo de alguien de confianza ante temas serios.
- **Lectura de la emoción.** Cada mensaje pasa por Google Cloud Natural Language (sentimiento y entidades) y el resultado entra en el contexto de la respuesta.
- **Jerga nueva.** Si el modelo marca un término que conviene consultar, el backend lo busca en Tavily y vuelve a redactar la respuesta.
- **Memoria.** Guarda en Firestore datos que el usuario menciona, para usarlos cuando su perfil está cargado, y mantiene un resumen de cada conversación.
- **Conversaciones.** El modelo les pone título; se pueden buscar, renombrar y borrar. En escritorio, al subir se cargan los mensajes anteriores.
- **Cuentas y perfil.** Registro (mayores de 18) e inicio de sesión con correo y contraseña en Firebase Authentication; se editan nombre, fecha de nacimiento, género y foto.
- **Vista para móvil**, con la lista de conversaciones y el chat en pantallas separadas.

Los mensajes se envían a servicios externos (OpenAI, Google y, cuando hay búsqueda, Tavily).

## Capturas

Son de la web corriendo en local contra un backend simulado, sin claves ni servicios externos. La cuenta y las conversaciones son de ejemplo, y las respuestas que se ven están escritas a mano para la demostración: no las generó el modelo.

<table>
  <tr>
    <td width="50%"><img src="docs/capturas/escribiendo.jpg" alt="Chat con el indicador de escritura"><br><sub><b>Respuesta en curso.</b> El indicador de escritura mientras llegan las burbujas.</sub></td>
    <td width="50%"><img src="docs/capturas/acceso.jpg" alt="Pantalla de inicio de sesión"><br><sub><b>Acceso.</b> La pantalla de inicio de sesión.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/capturas/perfil.jpg" alt="Ventana de perfil"><br><sub><b>Perfil.</b> Nombre, fecha de nacimiento, género y foto, editables desde el chat.</sub></td>
    <td width="50%"><img src="docs/capturas/movil.jpg" alt="Cuatro pantallas de SAGE AI en un celular"><br><sub><b>En el celular.</b> La lista de conversaciones y el chat van en pantallas separadas.</sub></td>
  </tr>
</table>

## Tecnologías

| Parte | Tecnologías |
|---|---|
| Backend | Python 3.11, FastAPI 0.109.0, Uvicorn 0.27.0, Pydantic 2.5.3, python-socketio 5.11.2 |
| Servicios | OpenAI 1.10.0, google-cloud-language 2.13.1, Tavily (por HTTP con httpx 0.28.1) |
| Datos y cuentas | firebase-admin 7.2.0 (Auth, Firestore, Storage), Redis 7 con redis-py 5.0.3 |
| Web | React 18.3.1, Vite 5.4.21, Redux Toolkit 2.11.2, React Router 6.30.3, Tailwind CSS 3.4.19, Framer Motion 12.38.0 |
| Cliente | Firebase JS 10.14.1, socket.io-client 4.8.3, Axios 1.13.6 |
| Despliegue local | Docker Compose, Nginx |

## Estructura

```
app/
  main.py          aplicación FastAPI y Socket.IO
  config.py        variables de entorno y personalidad de SAGE
  api/             rutas REST, eventos de Socket.IO y verificación de token
  services/        respuesta del modelo, emoción, búsqueda y memoria
  models/          esquemas Pydantic
  utils/           acceso a Firebase y división en burbujas
frontend/
  src/             páginas, componentes, hooks, servicios y estado
  Dockerfile       compilación y Nginx
docker-compose.yml Redis, backend y web
```

## Cómo ejecutarlo

### Requisitos

- Python 3.11 y Node.js 20 (las versiones de las imágenes Docker).
- Un proyecto de Firebase con Authentication (correo y contraseña; Google para ese botón), Firestore (base de datos predeterminada) y Storage.
- Claves de OpenAI y Tavily, y la API de Cloud Natural Language habilitada en Google Cloud.
- Dos archivos de credenciales en la raíz, que no vienen en el repositorio: `firebase-adminsdk.json` (cuenta de servicio de Firebase) y `google-credentials.json` (Natural Language).

El nombre del bucket de Storage está escrito en `app/utils/firebase_utils.py`: hay que cambiarlo por el del proyecto propio.

### Backend

```bash
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:application --reload --port 8000
```

En Windows (CMD o PowerShell), el entorno se activa con `venv\Scripts\activate` y el archivo se copia con `copy .env.example .env`.

En `.env` hay que completar:

```
OPENAI_API_KEY=...
TAVILY_API_KEY=...
FIREBASE_CREDENTIALS_PATH=firebase-adminsdk.json
GOOGLE_APPLICATION_CREDENTIALS=google-credentials.json
REDIS_URL=redis://localhost:6379
```

Redis se puede levantar con `docker compose up -d redis`. Sin Redis, deja `REDIS_URL` vacío.

El punto de entrada es `app.main:application`, que incluye Socket.IO. Con `app.main:app` (el que usa `run.bat`) el chat de la web no funciona.

La documentación de la API queda en `http://localhost:8000/docs`.

### Web

```bash
cd frontend
npm ci
cp .env.example .env
npm run dev
```

En Windows (CMD o PowerShell), el archivo se copia con `copy .env.example .env`.

En `frontend/.env` van los datos de la app web de Firebase (`VITE_FIREBASE_*`) y las direcciones del backend, que por defecto apuntan a `http://localhost:8000`. La web queda en `http://localhost:5173`.

### Con Docker

```bash
docker compose up --build redis backend
```

Necesita los dos archivos de credenciales y las variables de `.env`. Dentro del contenedor, `docker-compose.yml` usa `firebase-adminsdk.json` también para Natural Language, así que esa cuenta debe tener acceso a la API.

El contenedor de la web no compila tal como está: su `Dockerfile` instala solo dependencias de producción y Vite es de desarrollo. La web se ejecuta con los pasos de arriba.

## Pruebas

No hay pruebas automatizadas. `python diagnose_firebase.py` sirve para revisar la conexión: lista las colecciones y escribe y borra un documento de prueba.

## Limitaciones conocidas

- La verificación de identidad en el canal en tiempo real está incompleta.
- El perfil de una cuenta recién registrada no se puede volver a leer por el formato de la fecha de nacimiento; al entrar de nuevo, el chat da error hasta guardar otra vez la fecha desde el perfil.
- El ingreso como invitado y el ingreso con Google están a medias: crean el usuario, pero no permiten conversar.
- En el perfil, cambiar la contraseña, eliminar la cuenta y compartir datos no tienen efecto, y cambiar el correo no cambia el de acceso.
- No hay botón para cerrar sesión.
- Al borrar una conversación se eliminan sus mensajes, pero no el resumen que el sistema guarda de ella.

## Equipo

Proyecto de dos personas, según el historial de commits:

- **Fabricio Obando** ([@Federjj](https://github.com/Federjj); 13 commits de desarrollo, uno de ellos de fusión): base del backend y de la web, incluida la extracción de datos para la memoria; rediseño de la interfaz; gestión de conversaciones; perfil, fecha de nacimiento y foto.
- **Kevin** ([@kev-developer](https://github.com/kev-developer); 4 commits): resumen de las conversaciones, su guardado en Firestore y su uso en las respuestas; además, ajustes menores.

## English summary

- Emotional-support chat for Latin American university students: React web client and FastAPI backend. Prototype, not a mental health service.
- Real-time chat over Socket.IO; `gpt-4o-mini` replies arrive split into short message bubbles.
- Google Cloud Natural Language adds sentiment and entities to the context; unfamiliar slang can be looked up with Tavily.
- Firebase Authentication, Firestore and Storage for accounts, conversations, profile data and memory; Redis for Socket.IO.
- Run the backend with `uvicorn app.main:application` and the web client with `npm run dev`; credentials are not included.
- No automated tests. Guest access, Google sign-in, profile reload and several account settings are unfinished.
- Identity verification on the real-time channel is incomplete, there is no sign-out button, and deleting a conversation removes its messages but not the summary the system stores for it.
- Two-person project: Fabricio Obando ([@Federjj](https://github.com/Federjj), 13 development commits) and Kevin ([@kev-developer](https://github.com/kev-developer), 4 commits).
- The screenshots come from the web client running locally against a mock backend, with a sample account and hand-written replies (not model output).
