"""
Servicio para extraer datos del usuario de la conversación
y guardarlos automáticamente en historic_user
"""

from openai import AsyncOpenAI
from app.config import settings
from app.utils.firebase_utils import FirebaseUtils
import json
import httpx

SUMARIZER_LIMIT = 30


class HistoricExtractorService:

    def __init__(self):
        http_client = httpx.AsyncClient()
        self.client = AsyncOpenAI(
            api_key=settings.OPENAI_API_KEY, http_client=http_client
        )
        self.firebase = FirebaseUtils()

    async def extract_and_save(
        self, user_id: str, user_message: str, assistant_response: str
    ):
        """
        Analiza el intercambio y guarda datos relevantes en historic_user.
        Se llama después de cada respuesta definitiva de SAGE.
        """
        # Usuarios guest no acumulan histórico
        if not user_id:
            return

        prompt = f"""Analiza este intercambio de chat y extrae SOLO datos concretos 
del usuario que valga la pena recordar para conversaciones futuras.

Usuario dijo: "{user_message}"
SAGE respondió: "{assistant_response}"

Responde SOLO con un JSON con los campos que puedas extraer.
Si no hay nada relevante responde exactamente: null

Campos posibles (usa solo los que apliquen):
{{
  "nombre_del_usuario": "string",
  "nickname_del_usuario": "string",
  "edad_del_usuario": "number",
  "estudios_del_usuario": "string con carrera/universidad",
  "gustos_del_usuario": ["lista"],
  "miedos_del_usuario": ["lista"],
  "metas_del_usuario": ["lista"],
  "problemas_del_usuario": ["lista"],
  "novia": [{{"nombre": "string", "estado": "string", "promiscuo": "boolean", "genero": "string", "edad": "number", "ocupacion": "string", "fiel": "boolean", "relacion_estable": "boolean", "tiempo_juntos": "string", "como_se_conocieron": "string", "gustos_de_novia": ["lista"], "disgustos_de_novia": ["lista"], "expectativas_de_novia": ["lista"], "personalidad_de_novia": "string", "hobbies_de_novia": ["lista"],  "amigos_de_novia": ["lista"], "relacion_con_novia": "string"}}],
  "familia_de_novia": [{{"nombre": "string", "parentesco": "string", "ocupacion": "string"}}],
  "amigos_del_usuario": "string descripción",
  "trabajo_del_usuario": "string",
  "ciudad_del_usuario": "string",
  "pais_del_usuario": "string",
  "vicios_del_usuario": ["lista"],
  "habilidades_del_usuario": ["lista"],
  "temperamento_del_usuario": "string",
  "estado_salud_del_usuario": "string",
  "rasgos_destacables_del_usuario": ["lista"],
  "genero_del_usuario": "string",
  "direccion_del_usuario": "string",
  "familiares_del_usuario": [{{"nombre": "string", "parentesco": "string", "ocupacion": "string"}}],
  "suenos_del_usuario": ["lista"],
  "informacion_personal_del_usuario": "string",
  "grado_instruccion_del_usuario": "string",
  "autopercepcion_del_usuario": "string",
  "status_social_del_usuario": "string",
  "pertenencias_del_usuario": ["lista"],
  "proyectos_del_usuario": ["lista"],
  "hijos_del_usuario": [{{"nombre": "string", "edad": "number", "genero": "string"}}],
  "recuerdos_importantes_del_usuario": ["lista"],
  "anecdotas_memorables_del_usuario": ["lista"],
  "rutina_del_usuario": "string",
  "esposa_del_usuario": {{ "nombre": "string", "estado": "string"}},
  "enamoramiento_del_usuario": "string",
  "pensamiento_del_usuario": "string",
  "ideologias_del_usuario": ["lista"],
  "temas_sensibles_del_usuario": ["lista"],
  "gustos_comicos_del_usuario": ["lista"],
  "medicamentos_del_usuario": ["lista"],
  "estatura_del_usuario": "number",
  "complexion_fisica_del_usuario": "string",
  "tono_piel_del_usuario": "string",
  "raza_del_usuario": "string",
  "incomodidades_del_usuario": ["lista"],
  "disgustos_del_usuario": ["lista"],
  "penas_del_usuario": ["lista"],
  "aversiones_del_usuario": ["lista"],
  "fobias_del_usuario": ["lista"],
  "virtudes_del_usuario": ["lista"],
  "traumas_del_usuario": ["lista"],
  "valores_del_usuario": ["lista"],
  "ideales_del_usuario": ["lista"],
  "creencias_del_usuario": ["lista"],
  "prejuicios_del_usuario": ["lista"],
  "fortalezas_del_usuario": ["lista"],
  "debilidades_del_usuario": ["lista"],
  "aspiraciones_del_usuario": ["lista"],
  "motivaciones_del_usuario": ["lista"],
  "prioridades_del_usuario": ["lista"],
  "atributos_del_usuario": ["lista"],
  "estilo_del_usuario": "string",
  "filias_del_usuario": ["lista"],
  "vivencias_del_usuario": ["lista"],
  "legado_del_usuario": "string",
  "vinculos_del_usuario": ["lista"],
  "raices_del_usuario": "string",
  "manias_del_usuario": ["lista"],
  "pretensiones_del_usuario": ["lista"],
  "potencial_del_usuario": "string",
  "esencia_del_usuario": "string",
  "paradojas_del_usuario": ["lista"]
}}

IMPORTANTE:
- Solo extrae lo que el usuario dijo EXPLÍCITAMENTE
- No infergas ni supongas nada
- Si menciona una persona con nombre, guárdalo
- Si no hay nada concreto que guardar, responde null"""

        try:
            response = await self.client.chat.completions.create(
                model=settings.OPENAI_MODEL,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.1,
                max_tokens=800,
            )

            raw = response.choices[0].message.content.strip()

            if raw == "null" or not raw:
                return

            # Limpiar posibles backticks
            raw = raw.replace("```json", "").replace("```", "").strip()
            extracted = json.loads(raw)

            if not extracted:
                return

            # Guardar cada campo extraído en Firebase
            for field, value in extracted.items():
                if value is not None:
                    await self.firebase.update_historic_data(
                        user_id=user_id, field=field, value=value
                    )

            # print(f"[HISTORIC] Guardado para {user_id}: {list(extracted.keys())}")

        except json.JSONDecodeError:
            print(f"[HISTORIC] JSON inválido, se omite extracción")
        except Exception as e:
            print(f"[HISTORIC] Error en extracción: {e}")
            # No lanzar excepción, esto no debe romper el flujo principal

    async def summarize_conversation(self, session_id: str) -> dict[str, str]:
        """
        Toma un session_id, obtiene los mensajes de la sesión y los resume en un JSON
        con los campos 'user' y 'assistant' con sus respectivos resúmenes.

        Args:
            session_id: ID de la sesión de chat

        Returns:
            Dict con formato {'user': 'resumen del usuario', 'assistant': 'resumen del asistente'}
        """
        # Obtener mensajes de la sesión desde Firebase
        try:
            chat_messages = await self.firebase.get_session_messages(
                session_id, limit=SUMARIZER_LIMIT
            )
            chat_messages = chat_messages[: (SUMARIZER_LIMIT - 10)]
        except Exception as e:
            print(
                f"[HISTORIC] Error al obtener mensajes de la sesión {session_id}: {e}"
            )
            # Retornar un resumen por defecto en caso de error
            return {
                "user": "Error al obtener mensajes de la sesión",
                "assistant": "Error al obtener mensajes de la sesión",
            }

        # Convertir ChatMessage a formato dict con 'role' y 'content'
        messages = []
        for msg in chat_messages:
            messages.append({"role": msg.role, "content": msg.content})

        # Separar mensajes por rol
        user_messages = []
        assistant_messages = []

        for msg in messages:
            if msg.get("role") == "user":
                user_messages.append(msg.get("content", ""))
            elif msg.get("role") == "assistant":
                assistant_messages.append(msg.get("content", ""))

        # Crear texto combinado para cada rol
        user_text = "\n".join([f"- {msg}" for msg in user_messages])
        assistant_text = "\n".join([f"- {msg}" for msg in assistant_messages])

        prompt = f"""Analiza esta conversación y crea un resumen conciso para cada rol.

Mensajes del usuario:
{user_text}

Mensajes del asistente:
{assistant_text}

Responde SOLO con un JSON con los campos 'user' y 'assistant' con sus respectivos resúmenes.
Cada resumen debe ser un string conciso que capture la esencia de lo dicho por ese rol.

Ejemplo de formato:
{{
  "user": "Hoy he estado bastante ocupado con mi trabajo...",
  "assistant": "Estas haciendo un buen progreso, creo que es momento de tomarse un descanso..."
}}

IMPORTANTE:
- Los resúmenes deben ser objetivos y basados únicamente en el contenido proporcionado
- No agregues información que no esté en los mensajes
- Mantén cada resumen entre 1-3 oraciones
- Responde únicamente con el JSON, sin texto adicional"""

        try:
            response = await self.client.chat.completions.create(
                model=settings.OPENAI_MODEL,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.3,
                max_tokens=500,
            )

            raw = response.choices[0].message.content.strip()

            # Limpiar posibles backticks
            raw = raw.replace("```json", "").replace("```", "").strip()

            # Parsear el JSON
            summary = json.loads(raw)

            # Validar que tenga los campos esperados
            if (
                not isinstance(summary, dict)
                or "user" not in summary
                or "assistant" not in summary
            ):
                raise ValueError(
                    "El JSON no contiene los campos 'user' y 'assistant' requeridos"
                )

            print("resumen...")
            print(summary)
            return summary

        except json.JSONDecodeError:
            print(f"[HISTORIC] JSON inválido en resumen de conversación")
            # Retornar un resumen por defecto en caso de error
            return {
                "user": "Error al procesar resumen de usuario",
                "assistant": "Error al procesar resumen de asistente",
            }
        except Exception as e:
            print(f"[HISTORIC] Error en resumen de conversación: {e}")
            # Retornar un resumen por defecto en caso de error
            return {
                "user": "Error al procesar resumen de usuario",
                "assistant": "Error al procesar resumen de asistente",
            }
