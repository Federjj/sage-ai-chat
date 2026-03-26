# SAGE AI - Backend

Chatbot de acompañamiento emocional y casual para estudiantes universitarios latinoamericanos.

## Tecnologías

- **Backend**: Python 3.10+ con FastAPI
- **IA**: OpenAI GPT-4o-mini
- **Análisis Emocional**: Google Natural Language API
- **Búsqueda**: Tavily API
- **Base de Datos**: Firebase (TODO: Por configurar)

## Estructura del Proyecto

```
SAGEAI CODE/
├── app/
│   ├── api/
│   │   ├── __init__.py
│   │   └── routes.py          # Endpoints de la API
│   ├── models/
│   │   ├── __init__.py
│   │   └── schemas.py         # Modelos Pydantic
│   ├── services/
│   │   ├── __init__.py
│   │   ├── emotion_service.py # Google NLP
│   │   ├── sage_service.py    # OpenAI + lógica principal
│   │   └── search_service.py  # Tavily
│   ├── utils/
│   │   ├── __init__.py
│   │   └── firebase_utils.py  # TODO: Firebase
│   ├── __init__.py
│   ├── config.py              # Configuración
│   └── main.py                # Aplicación principal
├── google-credentials.json  # Credenciales Google
├── .env.example
├── .gitignore
├── requirements.txt
└── README.md
```

## Instalación

### 1. Clonar el repositorio (si aplica)

```bash
cd "SAGEAI CODE"
```

### 2. Crear entorno virtual

```bash
python -m venv venv
```

### 3. Activar entorno virtual

**Windows (PowerShell):**

```powershell
.\venv\Scripts\Activate.ps1
```

**Windows (CMD):**

```cmd
.\venv\Scripts\activate.bat
```

### 4. Instalar dependencias

```bash
pip install -r requirements.txt
```

### 5. Configurar variables de entorno

Copia `.env.example` a `.env` y verifica que las credenciales estén correctas:

```bash
copy .env.example .env
```

Las credenciales ya están configuradas en `.env.example`:

- OpenAI API Key
- Google NLP credentials (archivo JSON)
- Tavily API Key
- Firebase (TODO: Por configurar)

## Ejecutar el Servidor

### Modo desarrollo (con auto-reload)

```bash
python app/main.py
```

O usando uvicorn directamente:

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

El servidor estará disponible en:

- **API**: http://localhost:8000
- **Documentación interactiva**: http://localhost:8000/docs
- **Documentación alternativa**: http://localhost:8000/redoc

## Endpoints Principales

### POST `/api/v1/chat`

Envía un mensaje a SAGE y recibe una respuesta.

**Request:**

```json
{
  "user_id": "user_123",
  "session_id": "session_456",
  "message": "Hola SAGE, estoy estresado por los exámenes",
  "history": [],
  "user_profile": {
    "user_id": "user_123",
    "name": "Carlos",
    "age": 21,
    "gender": "masculino"
  }
}
```

**Response:**

```json
{
  "response": "Uff, los exámenes siempre estresan 😅 ¿Cuál te tiene más preocupado?",
  "emotion_data": {
    "score": -0.3,
    "magnitude": 0.8,
    "mood": "negativo con intensidad moderada",
    "top_entities": [{ "name": "examen", "type": "EVENT", "salience": 0.8 }]
  },
  "search_performed": false,
  "search_terms": null
}
```

### GET `/api/v1/health`

Verifica el estado del servidor.

## Flujo de Procesamiento

1. **Recepción**: El backend recibe mensaje + historial + perfil del usuario
2. **Análisis Emocional**: Google NLP analiza el sentimiento del mensaje
3. **Compresión**: Se comprime el JSON de Google a datos esenciales
4. **Construcción de Prompt**: Se construye el system prompt con contexto del usuario y emoción
5. **Generación**: OpenAI genera la respuesta
6. **Búsqueda (si necesario)**: Si SAGE usa `TOOL_SEARCH`, se busca en Tavily y se regenera
7. **Respuesta**: Se retorna la respuesta final
8. **TODO**: Guardar en Firebase cuando esté configurado

## Sistema de Búsqueda (Tavily)

SAGE puede buscar información cuando encuentra términos desconocidos:

**Caso A - Sin búsqueda:**

```
Usuario: "Estoy estresado"
→ SAGE responde directamente
```

**Caso B - Con búsqueda:**

```
Usuario: "Me gusta el obstwt"
→ SAGE detecta término desconocido
→ Usa TOOL_SEARCH["obstwt"]
→ Backend busca en Tavily
→ SAGE regenera respuesta con contexto
→ Responde naturalmente sin mencionar la búsqueda
```

## Personalidad de SAGE

- Tono informal y cercano (amigo universitario latino)
- Jerga: "que fue", "dale", "uff", "a las justas", "chévere"
- Respuestas cortas (máximo 4 oraciones)
- Emojis con moderación
- Nunca suena como psicólogo ni robot
- Valida emociones antes de dar consejos

## Firebase (TODO)

Pendiente de configurar:

### Colecciones:

- **users**: Datos de usuarios
- **sessions**: Sesiones de chat
- **messages**: Mensajes (subcollection de sessions)
- **historic_user**: Datos históricos del usuario

### Funcionalidades pendientes:

- Estructura definida en `firebase_utils.py`
- Configurar credenciales
- Implementar métodos CRUD
- Autenticación de usuarios
- Sistema de usuarios guest (24h)
- Script de limpieza de guests expirados

## Testing

Para probar el endpoint principal, puedes usar la documentación interactiva en `/docs` o curl:

```bash
curl -X POST "http://localhost:8000/api/v1/chat" \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": "test_user",
    "session_id": "test_session",
    "message": "Hola SAGE",
    "history": []
  }'
```

## Notas Importantes

1. **Google NLP**: Las credenciales están en `google-credentials.json`
2. **OpenAI**: La API key está en `.env.example` (copiar a `.env`)
3. **Tavily**: La API key está en `.env.example`
4. **Firebase**: TODO - Pendiente de configurar
5. **Usuarios Guest**: Se crean automáticamente y expiran en 24h
6. **Historial**: Solo se envían los últimos 10 mensajes a OpenAI

## TODOs

- [ ] Configurar Firebase y credenciales
- [ ] Implementar métodos de `firebase_utils.py`
- [ ] Crear endpoints de autenticación
- [ ] Crear endpoints de sesiones
- [ ] Crear script de limpieza de usuarios guest
- [ ] Agregar tests unitarios
- [ ] Agregar logging estructurado
- [ ] Configurar rate limiting
- [ ] Agregar métricas y monitoreo

## Desarrollo

Desarrollado para el proyecto SAGE AI - Acompañamiento emocional universitario.

---
