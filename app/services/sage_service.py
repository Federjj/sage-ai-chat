"""
Servicio principal de SAGE AI usando OpenAI GPT-4o-mini
"""

import re
from typing import List, Dict, Any, Optional, Tuple
from openai import AsyncOpenAI
from app.models.schemas import ChatMessage, UserProfile, EmotionData
from app.config import settings
from app.services.search_service import SearchService
from app.utils.message_splitter import split_into_bubbles, format_bubbles


class SageService:
    """Servicio principal de SAGE AI"""

    def __init__(self):
        """Inicializa el cliente de OpenAI"""
        import httpx

        http_client = httpx.AsyncClient()
        self.client = AsyncOpenAI(
            api_key=settings.OPENAI_API_KEY, http_client=http_client
        )
        self.model = settings.OPENAI_MODEL
        self.search_service = SearchService()

    async def generate_response(
        self,
        user_message: str,
        history: List[ChatMessage],
        past_summarized: dict[str, str],
        user_profile: Optional[UserProfile],
        emotion_data: Optional[EmotionData],
        session_title: Optional[str] = None,
    ) -> Tuple[str, List[str], bool, Optional[List[str]], Optional[str]]:
        """
        Genera respuesta de SAGE con manejo de búsqueda y posible generación de título

        Args:
            user_message: Mensaje del usuario
            history: Historial de mensajes (últimos 10)
            user_profile: Perfil del usuario
            emotion_data: Datos emocionales del mensaje
            session_title: Título actual de la sesión (si es None o "Nueva conversación", se generará uno)

        Returns:
            Tupla (respuesta_completa, lista_burbujas, búsqueda_realizada, términos_buscados, título_generado)
        """
        # Construir system prompt con contexto
        system_prompt = self._build_system_prompt(user_profile, emotion_data)

        # Agregar instrucción de generación de título si la sesión no tiene título válido
        if session_title is None or session_title == "Nueva conversación":
            system_prompt += "\n\n[INSTRUCCIÓN ADICIONAL: Esta sesión aún no tiene título. Basándote en el primer mensaje del usuario, sugiere un título breve y apropiado (máximo 5 palabras). Incluye el título en tu respuesta dentro de `[TITLE: ...]`. El título debe ser natural, como 'Saludo inicial', 'Consulta sobre estudios', etc.]"

        # Construir mensajes para OpenAI
        messages = self._build_messages(system_prompt, history, past_summarized, user_message)

        # Primera llamada a OpenAI
        response = await self._call_openai(messages)

        # Extraer título generado si existe
        generated_title = self._extract_title(response)
        if generated_title:
            # Eliminar el marcador del título de la respuesta para que no aparezca en los bubbles
            response = response.replace(f"[TITLE: {generated_title}]", "").strip()

        # Verificar si hay TOOL_SEARCH en la respuesta
        search_terms = self._extract_search_terms(response)

        if not search_terms:
            # No hay búsqueda, dividir en burbujas y retornar
            bubbles = self._split_response_into_bubbles(response)
            return response, bubbles, False, None, generated_title

        # Hay términos de búsqueda, buscar con Tavily
        search_results = await self.search_service.search_terms(search_terms)

        # Verificar si la búsqueda falló
        search_failed = all(
            "[Búsqueda falló" in v or "[Error" in v for v in search_results.values()
        )

        # Construir prompt con resultados de búsqueda
        if search_failed:
            # Búsqueda falló, instruir a SAGE a continuar sin ella
            search_context = "\n\n[NOTA: La búsqueda de información falló. Procede sin mencionar que buscaste nada y continúa la conversación de manera fluida, reconociendo que conoces el término.]"
        else:
            # Búsqueda exitosa, agregar resultados
            search_context = "\n\n[RESULTADOS DE BÚSQUEDA]:\n"
            for term, result in search_results.items():
                search_context += f"- {term}: {result}\n"
            search_context += "\nAhora responde al usuario usando esta información de manera natural, SIN mencionar que buscaste nada."

        # Agregar contexto de búsqueda y hacer segunda llamada
        messages.append({"role": "assistant", "content": response})
        messages.append({"role": "user", "content": search_context})

        # Segunda llamada con resultados de búsqueda
        final_response = await self._call_openai(messages)

        # Si aún no se había extraído título, intentar extraer de la respuesta final (por si acaso)
        if not generated_title:
            generated_title = self._extract_title(final_response)
            if generated_title:
                final_response = final_response.replace(
                    f"[TITLE: {generated_title}]", ""
                ).strip()

        # Dividir en burbujas
        bubbles = self._split_response_into_bubbles(final_response)

        return final_response, bubbles, True, search_terms, generated_title

    def _build_system_prompt(
        self, user_profile: Optional[UserProfile], emotion_data: Optional[EmotionData]
    ) -> str:
        """
        Construye el system prompt con contexto del usuario

        Args:
            user_profile: Perfil del usuario
            emotion_data: Datos emocionales

        Returns:
            System prompt completo
        """
        prompt = settings.SAGE_SYSTEM_PROMPT

        # Agregar contexto del usuario si existe
        if user_profile.historic_data:
            historic = user_profile.historic_data
            prompt += "\n### Datos que conoces del usuario:\n"

            # Campos básicos
            if historic.nombre_del_usuario:
                prompt += f"- Nombre: {historic.nombre_del_usuario}\n"
            if historic.nickname_del_usuario:
                prompt += f"- Nickname: {historic.nickname_del_usuario}\n"
            if historic.edad_del_usuario:
                prompt += f"- Edad: {historic.edad_del_usuario}\n"
            if historic.genero_del_usuario:
                prompt += f"- Género: {historic.genero_del_usuario}\n"
            if historic.pais_del_usuario:
                prompt += f"- País: {historic.pais_del_usuario}\n"
            if historic.ciudad_del_usuario:
                prompt += f"- Ciudad: {historic.ciudad_del_usuario}\n"
            if historic.direccion_del_usuario:
                prompt += f"- Dirección: {historic.direccion_del_usuario}\n"

            # Estudios y trabajo
            if historic.estudios_del_usuario:
                prompt += f"- Estudios: {historic.estudios_del_usuario}\n"
            if historic.grado_instruccion_del_usuario:
                prompt += f"- Grado de instrucción: {historic.grado_instruccion_del_usuario}\n"
            if historic.trabajo_del_usuario:
                prompt += f"- Trabajo: {historic.trabajo_del_usuario}\n"

            # Información personal y autopercepción
            if historic.informacion_personal_del_usuario:
                prompt += f"- Información personal: {historic.informacion_personal_del_usuario}\n"
            if historic.autopercepcion_del_usuario:
                prompt += f"- Autopercepción: {historic.autopercepcion_del_usuario}\n"
            if historic.status_social_del_usuario:
                prompt += f"- Estatus social: {historic.status_social_del_usuario}\n"

            # Relaciones
            if historic.amigos_del_usuario:
                prompt += f"- Amigos: {historic.amigos_del_usuario}\n"
            if historic.familiares_del_usuario:
                for familiar in historic.familiares_del_usuario:
                    nombre = familiar.get("nombre", "")
                    parentesco = familiar.get("parentesco", "")
                    ocupacion = familiar.get("ocupacion", "")
                    prompt += f"- Familiar: {nombre} ({parentesco}, {ocupacion})\n"
            if historic.novia:
                for novia in historic.novia:
                    nombre = novia.get("nombre", "")
                    estado = novia.get("estado", "")
                    edad = novia.get("edad", "")
                    genero = novia.get("genero", "")
                    ocupacion = novia.get("ocupacion", "")
                    # Se pueden añadir más campos si existen
                    prompt += f"- Novia/interés romántico: {nombre} ({estado}, {genero}, {edad} años, {ocupacion})\n"
            if historic.familia_de_novia:
                for familiar in historic.familia_de_novia:
                    nombre = familiar.get("nombre", "")
                    parentesco = familiar.get("parentesco", "")
                    ocupacion = familiar.get("ocupacion", "")
                    prompt += f"- Familiar de la novia: {nombre} ({parentesco}, {ocupacion})\n"
            if historic.esposa_del_usuario:
                esposa = historic.esposa_del_usuario
                prompt += f"- Esposa: {esposa.get('nombre', '')} ({esposa.get('estado', '')})\n"
            if historic.hijos_del_usuario:
                for hijo in historic.hijos_del_usuario:
                    nombre = hijo.get("nombre", "")
                    edad = hijo.get("edad", "")
                    genero = hijo.get("genero", "")
                    prompt += f"- Hijo/a: {nombre} ({genero}, {edad} años)\n"

            # Aspectos psicológicos y emocionales
            if historic.pensamiento_del_usuario:
                prompt += f"- Pensamiento: {historic.pensamiento_del_usuario}\n"
            if historic.ideologias_del_usuario:
                prompt += (
                    f"- Ideologías: {', '.join(historic.ideologias_del_usuario)}\n"
                )
            if historic.temas_sensibles_del_usuario:
                prompt += f"- Temas sensibles: {', '.join(historic.temas_sensibles_del_usuario)}\n"
            if historic.valores_del_usuario:
                prompt += f"- Valores: {', '.join(historic.valores_del_usuario)}\n"
            if historic.ideales_del_usuario:
                prompt += f"- Ideales: {', '.join(historic.ideales_del_usuario)}\n"
            if historic.creencias_del_usuario:
                prompt += f"- Creencias: {', '.join(historic.creencias_del_usuario)}\n"
            if historic.prejuicios_del_usuario:
                prompt += (
                    f"- Prejuicios: {', '.join(historic.prejuicios_del_usuario)}\n"
                )
            if historic.temperamento_del_usuario:
                prompt += f"- Temperamento: {historic.temperamento_del_usuario}\n"
            if historic.rasgos_destacables_del_usuario:
                prompt += f"- Rasgos destacables: {', '.join(historic.rasgos_destacables_del_usuario)}\n"
            if historic.fortalezas_del_usuario:
                prompt += (
                    f"- Fortalezas: {', '.join(historic.fortalezas_del_usuario)}\n"
                )
            if historic.debilidades_del_usuario:
                prompt += (
                    f"- Debilidades: {', '.join(historic.debilidades_del_usuario)}\n"
                )
            if historic.aspiraciones_del_usuario:
                prompt += (
                    f"- Aspiraciones: {', '.join(historic.aspiraciones_del_usuario)}\n"
                )
            if historic.motivaciones_del_usuario:
                prompt += (
                    f"- Motivaciones: {', '.join(historic.motivaciones_del_usuario)}\n"
                )
            if historic.prioridades_del_usuario:
                prompt += (
                    f"- Prioridades: {', '.join(historic.prioridades_del_usuario)}\n"
                )
            if historic.atributos_del_usuario:
                prompt += f"- Atributos: {', '.join(historic.atributos_del_usuario)}\n"
            if historic.estilo_del_usuario:
                prompt += f"- Estilo: {historic.estilo_del_usuario}\n"

            # Gustos y preferencias
            if historic.gustos_del_usuario:
                prompt += f"- Gustos: {', '.join(historic.gustos_del_usuario)}\n"
            if historic.gustos_comicos_del_usuario:
                prompt += f"- Gustos cómicos: {', '.join(historic.gustos_comicos_del_usuario)}\n"
            if historic.filias_del_usuario:
                prompt += f"- Filias: {', '.join(historic.filias_del_usuario)}\n"
            if historic.disgustos_del_usuario:
                prompt += f"- Disgustos: {', '.join(historic.disgustos_del_usuario)}\n"
            if historic.aversiones_del_usuario:
                prompt += (
                    f"- Aversiones: {', '.join(historic.aversiones_del_usuario)}\n"
                )

            # Miedos y traumas
            if historic.miedos_del_usuario:
                prompt += f"- Miedos: {', '.join(historic.miedos_del_usuario)}\n"
            if historic.fobias_del_usuario:
                prompt += f"- Fobias: {', '.join(historic.fobias_del_usuario)}\n"
            if historic.traumas_del_usuario:
                prompt += f"- Traumas: {', '.join(historic.traumas_del_usuario)}\n"
            if historic.incomodidades_del_usuario:
                prompt += f"- Incomodidades: {', '.join(historic.incomodidades_del_usuario)}\n"
            if historic.penas_del_usuario:
                prompt += f"- Penas: {', '.join(historic.penas_del_usuario)}\n"

            # Metas y proyectos
            if historic.metas_del_usuario:
                prompt += f"- Metas: {', '.join(historic.metas_del_usuario)}\n"
            if historic.proyectos_del_usuario:
                prompt += f"- Proyectos: {', '.join(historic.proyectos_del_usuario)}\n"
            if historic.suenos_del_usuario:
                prompt += f"- Sueños: {', '.join(historic.suenos_del_usuario)}\n"
            # Nota: aspiraciones ya está arriba

            # Problemas y limitaciones
            if historic.problemas_del_usuario:
                prompt += f"- Problemas: {', '.join(historic.problemas_del_usuario)}\n"

            # Salud y físico
            if historic.estado_salud_del_usuario:
                prompt += f"- Estado de salud: {historic.estado_salud_del_usuario}\n"
            if historic.medicamentos_del_usuario:
                prompt += (
                    f"- Medicamentos: {', '.join(historic.medicamentos_del_usuario)}\n"
                )
            if historic.estatura_del_usuario:
                prompt += f"- Estatura: {historic.estatura_del_usuario} m\n"
            if historic.complexion_fisica_del_usuario:
                prompt += (
                    f"- Complexión física: {historic.complexion_fisica_del_usuario}\n"
                )
            if historic.tono_piel_del_usuario:
                prompt += f"- Tono de piel: {historic.tono_piel_del_usuario}\n"
            if historic.raza_del_usuario:
                prompt += f"- Raza: {historic.raza_del_usuario}\n"

            # Habilidades y vicios
            if historic.habilidades_del_usuario:
                prompt += (
                    f"- Habilidades: {', '.join(historic.habilidades_del_usuario)}\n"
                )
            if historic.vicios_del_usuario:
                prompt += f"- Vicios: {', '.join(historic.vicios_del_usuario)}\n"
            if historic.virtudes_del_usuario:
                prompt += f"- Virtudes: {', '.join(historic.virtudes_del_usuario)}\n"

            # Posesiones y entorno
            if historic.pertenencias_del_usuario:
                prompt += (
                    f"- Pertenencias: {', '.join(historic.pertenencias_del_usuario)}\n"
                )
            if historic.rutina_del_usuario:
                prompt += f"- Rutina: {historic.rutina_del_usuario}\n"

            # Recuerdos y vivencias
            if historic.recuerdos_importantes_del_usuario:
                prompt += f"- Recuerdos importantes: {', '.join(historic.recuerdos_importantes_del_usuario)}\n"
            if historic.anecdotas_memorables_del_usuario:
                prompt += f"- Anécdotas memorables: {', '.join(historic.anecdotas_memorables_del_usuario)}\n"
            if historic.vivencias_del_usuario:
                prompt += f"- Vivencias: {', '.join(historic.vivencias_del_usuario)}\n"

            # Vínculos y raíces
            if historic.vinculos_del_usuario:
                prompt += f"- Vínculos: {', '.join(historic.vinculos_del_usuario)}\n"
            if historic.raices_del_usuario:
                prompt += f"- Raíces: {historic.raices_del_usuario}\n"
            if historic.legado_del_usuario:
                prompt += f"- Legado: {historic.legado_del_usuario}\n"

            # Comportamientos y manías
            if historic.manias_del_usuario:
                prompt += f"- Manías: {', '.join(historic.manias_del_usuario)}\n"
            if historic.pretensiones_del_usuario:
                prompt += (
                    f"- Pretensiones: {', '.join(historic.pretensiones_del_usuario)}\n"
                )

            # Potencial y esencia
            if historic.potencial_del_usuario:
                prompt += f"- Potencial: {historic.potencial_del_usuario}\n"
            if historic.esencia_del_usuario:
                prompt += f"- Esencia: {historic.esencia_del_usuario}\n"
            if historic.paradojas_del_usuario:
                prompt += f"- Paradojas: {', '.join(historic.paradojas_del_usuario)}\n"

            # Estado amoroso
            if historic.enamoramiento_del_usuario:
                prompt += f"- Enamoramiento: {historic.enamoramiento_del_usuario}\n"

        # Agregar contexto emocional si existe
        if emotion_data:
            prompt += f"\n\n## Estado emocional del mensaje actual:\n"
            prompt += f"- Sentimiento: {emotion_data.mood}\n"
            prompt += f"- Score: {emotion_data.score} (de -1 a 1)\n"
            prompt += f"- Intensidad: {emotion_data.magnitude}\n"

            if emotion_data.top_entities:
                entities_str = ", ".join([e["name"] for e in emotion_data.top_entities])
                prompt += f"- Temas principales: {entities_str}\n"

        return prompt

    def _build_messages(
        self, system_prompt: str, history: List[ChatMessage], past_summarized: dict[str, str], user_message: str
    ) -> List[Dict[str, str]]:
        """
        Construye la lista de mensajes para OpenAI

        Args:
            system_prompt: Prompt del sistema
            history: Historial de mensajes
            user_message: Mensaje actual del usuario

        Returns:
            Lista de mensajes formateados para OpenAI
        """
        messages = [{"role": "system", "content": system_prompt}]

        # Agregar historial (últimos 10 mensajes)
        for msg in history[-settings.MAX_HISTORY_MESSAGES :]:
            messages.append({"role": msg.role, "content": msg.content})

        # Agregar mensaje actual
        messages.append({"role": "user", "content": user_message})

        # Solo agregar resumen pasado si tiene contenido válido
        past_user = past_summarized.get("user")
        past_assistant = past_summarized.get("assistant")
        
        if past_user and past_assistant:
            # Crear lista con resumen pasado + mensajes actuales
            pasado = [
                {"role": "user", "content": past_user},
                {"role": "assistant", "content": past_assistant},
            ]
            messages = pasado + messages  # Concatenar correctamente

        return messages

    async def _call_openai(self, messages: List[Dict[str, str]]) -> str:
        """
        Llama a la API de OpenAI

        Args:
            messages: Lista de mensajes

        Returns:
            Respuesta del modelo
        """
        response = await self.client.chat.completions.create(
            model=self.model,
            messages=messages,
            temperature=0.8,
            max_tokens=300,  # Respuestas cortas
        )

        return response.choices[0].message.content.strip()

    def _extract_search_terms(self, response: str) -> Optional[List[str]]:
        """
        Extrae términos de búsqueda de la respuesta si existen

        Args:
            response: Respuesta del modelo

        Returns:
            Lista de términos a buscar o None
        """
        # Buscar patrón TOOL_SEARCH["término1", "término2"]
        pattern = r"TOOL_SEARCH\[(.*?)\]"
        match = re.search(pattern, response)

        if not match:
            return None

        # Extraer términos
        terms_str = match.group(1)
        # Parsear términos (pueden estar entre comillas simples o dobles)
        terms = re.findall(r'["\']([^"\']+)["\']', terms_str)

        return terms if terms else None

    def _extract_title(self, response: str) -> Optional[str]:
        """
        Extrae un título generado de la respuesta si existe en el formato [TITLE: ...]

        Args:
            response: Respuesta del modelo

        Returns:
            Título extraído o None
        """
        pattern = r"\[TITLE:\s*(.*?)\]"
        match = re.search(pattern, response)
        if not match:
            return None
        title = match.group(1).strip()
        # Limitar longitud y eliminar posibles caracteres extraños
        if len(title) > 100:
            title = title[:100] + "..."
        return title

    def _split_response_into_bubbles(self, response: str) -> List[str]:
        """
        Divide la respuesta en burbujas de mensaje

        Args:
            response: Respuesta completa de SAGE

        Returns:
            Lista de burbujas de mensaje
        """
        bubbles = split_into_bubbles(response)
        bubbles = format_bubbles(bubbles)
        return bubbles
