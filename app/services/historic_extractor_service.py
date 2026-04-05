"""
Servicio para extraer datos del usuario de la conversación
y guardarlos automáticamente en historic_user
"""

from openai import AsyncOpenAI
from app.config import settings
from app.utils.firebase_utils import FirebaseUtils
import json
import httpx
from datetime import datetime, timedelta

SUMMARIZER_LIMIT = 60 #cantidad de mensajes por summarize (son 10 menos de lo establecido gracias a la memoria a corto plazo)
SUMMARIZER_ITERATION_LIMIT = 5 #cantidad de iteraciones que se espera para actualizar summarize en la bd
SUMMARIZER_MINUTES_OFFSET = 60 #tiempo entre actualización de summarize obligatorio en la bd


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
  "virtues_del_usuario": ["lista"],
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

        # Obtener summarize antiguo de la sesión actual(si existe)
        existing_summaries = await self.firebase.get_summarize(session_id)
        
        latest_summary = None
        iteration = 0
        
        if existing_summaries:
            # Obtener el último resumen (mayor iteración)
            # no es necesario conseguir el de mayor iteración, pero es por si se crean mas summarizes
            latest_summary = max(existing_summaries, key=lambda x: x.get("iteration", 0))
            iteration = latest_summary.get("iteration", 0)
            
            created_at = latest_summary.get("created_at")
            if created_at:
                # Convertir Firestore timestamp a datetime si es necesario
                created_at_dt = None
                # Intentar diferentes métodos de conversión
                if hasattr(created_at, 'to_pydatetime'):
                    # Es un objeto Firestore timestamp con método to_pydatetime
                    created_at_dt = created_at.to_pydatetime()
                elif hasattr(created_at, 'timestamp'):
                    # Tiene método timestamp() que devuelve segundos desde epoch
                    import time
                    created_at_dt = datetime.fromtimestamp(created_at.timestamp())
                elif hasattr(created_at, 'isoformat'):
                    # Es un objeto datetime-like, usarlo directamente
                    created_at_dt = created_at
                else:
                    # Intentar parsear como string o asumir que es datetime
                    created_at_dt = created_at
                
                if created_at_dt:
                    # Calcular diferencia de tiempo
                    time_diff = datetime.now() - created_at_dt
                    time_offset = timedelta(minutes=SUMMARIZER_MINUTES_OFFSET)
                    
                    # Si han pasado más de el tiempo establecido, forzar actualización de contenido
                    if time_diff > time_offset:
                        print(f"[SUMMARIZER] Han pasado {time_diff} desde created_at, forzando actualización de contenido")
                        # Saltar la lógica de iteración y proceder a generar nuevo resumen
                        pass
                    else:
                        # Si iterations es menor a 5, sumarle 1 y no hacer mas
                        if iteration < SUMMARIZER_ITERATION_LIMIT:
                            # Intentar parsear el contenido como JSON (debería ser un dict con 'user' y 'assistant')
                            try:
                                content = latest_summary.get("content", "")
                                if content:
                                    summary_dict = json.loads(content) if isinstance(content, str) else content

                                    if isinstance(summary_dict, dict) and "user" in summary_dict and "assistant" in summary_dict:
                                        # actualizar summarize con el mismo contenido pero iteración incrementada
                                        try:
                                            await self.firebase.update_summarize_iteration(
                                                session_id=session_id,
                                                summarize_id=latest_summary["summarize_id"],
                                                iteration=iteration + 1
                                            )
                                            print("[SUMMARIZER] agregada iteración en bd")
                                        except Exception as e:
                                            print(f"[HISTORIC] Error al crear resumen incremental: {e}")
                                        return summary_dict
                            except (json.JSONDecodeError, KeyError):
                                pass  # Si hay error, continuar y generar nuevo resumen
            else:
                # No hay created_at, aplicar lógica normal de iteración
                if iteration < 5:
                    # Intentar parsear el contenido como JSON (debería ser un dict con 'user' y 'assistant')
                    try:
                        content = latest_summary.get("content", "")
                        if content:
                            summary_dict = json.loads(content) if isinstance(content, str) else content

                            if isinstance(summary_dict, dict) and "user" in summary_dict and "assistant" in summary_dict:
                                # actualizar summarize con el mismo contenido pero iteración incrementada
                                try:
                                    await self.firebase.update_summarize_iteration(
                                        session_id=session_id,
                                        summarize_id=latest_summary["summarize_id"],
                                        iteration=iteration + 1
                                    )
                                    print("[SUMMARIZER] agregada iteración en bd")
                                except Exception as e:
                                    print(f"[HISTORIC] Error al crear resumen incremental: {e}")
                                return summary_dict
                    except (json.JSONDecodeError, KeyError):
                        pass  # Si hay error, continuar y generar nuevo resumen
            
        # Obtener mensajes de la sesión desde Firebase
        try:
            chat_messages = await self.firebase.get_session_messages(
                session_id, limit=SUMMARIZER_LIMIT
            )
            chat_messages = chat_messages[: (SUMMARIZER_LIMIT - 10)]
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

        #colocar summarize anterior si existe
        if latest_summary:
            content = latest_summary.get("content", "")
            if content:
                summary_dict = json.loads(content) if isinstance(content, str) else content

                if isinstance(summary_dict, dict) and "user" in summary_dict and "assistant" in summary_dict:
                    user_messages.append(summary_dict["user"])
                    assistant_messages.append(summary_dict["assistant"])
        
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
- Responde únicamente con el JSON, sin texto adicional
- Si se han mencionado nombres o números, estos deben estar también en el resumen
- En el resumen debe aparecer lo mas resaltante de lo que ha hablado el usuario
- No repitas información, si ya mencionaste algo en el resumen del usuario (user), no lo repitas en el resumen del asistente (assistant)"""

        try:
            response = await self.client.chat.completions.create(
                model=settings.OPENAI_MODEL,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.3,
                max_tokens=800,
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

            # Guardar el resumen en Firebase
            try:
                #si ya hay un summarize en la bd pero se ha llegado al limite (5)...
                if existing_summaries:
                    latest_summary = max(existing_summaries, key=lambda x: x.get("iteration", 0))

                    #actualizo iterations a 0 y actualizo content
                    await self.firebase.update_summarize(
                        session_id=session_id,
                        summarize_id=latest_summary["summarize_id"],
                        content=json.dumps(summary)
                    )
                    print("[SUMMARIZER] update a summarize en bd")
                else:
                    #no hay ningun sumarize guardado
                    await self.firebase.create_summarize(session_id=session_id,content=json.dumps(summary))
                    print("[SUMMARIZER] create a summarize en bd")

            except Exception as e:
                print(f"[SUMMARIZER] Error al guardar resumen en Firebase: {e}")
                # No lanzar excepción, solo loguear el error

            print("[SUMMARIZER] guardado nuevo summary en bd")
            return summary

        except json.JSONDecodeError:
            print(f"[SUMMARIZER] JSON inválido en resumen de conversación")
            # Retornar un resumen por defecto en caso de error
            return {
                "user": "Error al procesar resumen de usuario",
                "assistant": "Error al procesar resumen de asistente",
            }
        except Exception as e:
            print(f"[SUMMARIZER] Error en resumen de conversación: {e}")
            # Retornar un resumen por defecto en caso de error
            return {
                "user": "Error al procesar resumen de usuario",
                "assistant": "Error al procesar resumen de asistente",
            }
