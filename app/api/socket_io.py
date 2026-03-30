"""
Módulo Socket.IO para SAGE AI.
Maneja conexiones WebSocket y eventos de chat en tiempo real.
"""

import socketio
import os
from fastapi import FastAPI
from app.utils.firebase_utils import FirebaseUtils
from app.services.emotion_service import EmotionService
from app.services.sage_service import SageService
from app.models.schemas import ChatMessage, UserProfile
from typing import List, Optional
from app.services.historic_extractor_service import HistoricExtractorService

historic_extractor = HistoricExtractorService()
import asyncio
import json

# Configurar Redis para escalabilidad (opcional)
REDIS_URL = os.getenv("REDIS_URL")
if REDIS_URL:
    from socketio import AsyncRedisManager

    client_manager = AsyncRedisManager(REDIS_URL)
    print(f"Socket.IO usando Redis: {REDIS_URL}")
else:
    client_manager = None
    print("Socket.IO sin Redis (solo una instancia)")

# Crear servidor Socket.IO
sio = socketio.AsyncServer(
    async_mode="asgi",
    cors_allowed_origins="*",  # En producción restringir a dominios específicos
    logger=True,
    engineio_logger=True,
    client_manager=client_manager,
)

# Instancias de servicios
firebase_utils = FirebaseUtils()
emotion_service = EmotionService()
sage_service = SageService()


# Evento de conexión
@sio.event
async def connect(sid, environ, auth):
    """Maneja la conexión de un cliente"""
    print(f"Cliente conectado: {sid}")
    # Verificar autenticación si se proporciona token en auth
    if auth and "token" in auth:
        token = auth["token"]
        try:
            user_id = await firebase_utils.verify_token(token)
            if user_id:
                await sio.save_session(sid, {"user_id": user_id})
                print(f"  Autenticado como usuario: {user_id}")
            else:
                raise ConnectionRefusedError("Token inválido")
        except Exception as e:
            print(f"  Error de autenticación: {e}")
            raise ConnectionRefusedError("Autenticación fallida")
    else:
        # Permitir conexión sin autenticación (para guest)
        print(f"  Conexión sin token (guest)")
    await sio.emit("connected", {"sid": sid}, room=sid)


# Evento de desconexión
@sio.event
async def disconnect(sid):
    """Maneja la desconexión de un cliente"""
    print(f"Cliente desconectado: {sid}")


# Evento principal de chat
@sio.event
async def chat_message(sid, data):
    """
    Recibe un mensaje del usuario y responde con burbujas.
    Formato esperado:
    {
        "session_id": "session_123",
        "message": "Hola",
        "history": [{"role": "user", "content": "...", "created_at": "..."}],
        "user_profile": {...},
        "user_id": "user_123"
    }
    """
    print(f"chat_message recibido de {sid}: {data}")

    # Extraer datos
    session_id = data.get("session_id")
    user_message = data.get("message")
    history_data = data.get("history", [])
    user_profile_data = data.get("user_profile")
    user_id = data.get("user_id")

    if not session_id or not user_message:
        await sio.emit(
            "error", {"error": "session_id y message son requeridos"}, room=sid
        )
        return

    # Convertir history a lista de ChatMessage
    history = []
    for h in history_data:
        history.append(ChatMessage(**h))

    # Convertir user_profile a UserProfile si existe
    user_profile = None
    if user_profile_data:
        user_profile = UserProfile(**user_profile_data)

    try:
        # 1. Analizar emoción
        emotion_data = emotion_service.analyze_emotion(user_message)

        # 2. Obtener título actual de la sesión
        session_title = await firebase_utils.get_session_title(session_id)

        # genero resumen de conversaciones antiguas
        resumen = await historic_extractor.summarize_conversation(session_id)

        print("[[[[[[[[[[[[[[[resumen]]]]]]]]]]]]]]]")
        print(resumen.get("user"))
        print(resumen.get("assistant"))

        # 3. Generar respuesta de SAGE (con posible generación de título)
        (
            response_text,
            message_bubbles,
            search_performed,
            search_terms,
            generated_title,
        ) = await sage_service.generate_response(
            user_message=user_message,
            history=history,
            past_summarized= resumen,
            user_profile=user_profile,
            emotion_data=emotion_data,
            session_title=session_title,
        )

        # 3. Guardar mensaje del usuario en Firebase
        await firebase_utils.save_message(
            session_id=session_id,
            role="user",
            content=user_message,
            metadata={"emotion": emotion_data.dict()},
        )

        # 4. Guardar respuesta de SAGE en Firebase (un solo mensaje completo)
        await firebase_utils.save_message(
            session_id=session_id,
            role="assistant",
            content=response_text,
            metadata={
                "search_performed": search_performed,
                "search_terms": search_terms,
            },
        )

        # 5. Actualizar título de la sesión si se generó uno nuevo
        if generated_title:
            await firebase_utils.update_session_title(session_id, generated_title)
            print(f"Título de sesión actualizado: {generated_title}")

        # 6. Actualizar timestamp de la sesión
        await firebase_utils.update_session_timestamp(session_id)

        if user_id:
            asyncio.create_task(
                historic_extractor.extract_and_save(
                    user_id=user_id,
                    user_message=user_message,
                    assistant_response=response_text,
                )
            )

        # 6. Enviar burbujas una por una con delay (simulando typing)
        for i, bubble in enumerate(message_bubbles):
            await sio.emit(
                "assistant_bubble",
                {
                    "bubble": bubble,
                    "index": i,
                    "total": len(message_bubbles),
                    "session_id": session_id,
                },
                room=sid,
            )
            await asyncio.sleep(0.8)  # delay de 800ms entre burbujas

        # 7. Enviar evento de finalización
        await sio.emit(
            "assistant_complete",
            {
                "response": response_text,
                "session_id": session_id,
                "emotion_data": emotion_data.dict(),
                "search_performed": search_performed,
                "search_terms": search_terms,
                "generated_title": generated_title,
            },
            room=sid,
        )

    except Exception as e:
        print(f"Error en chat_message: {e}")
        await sio.emit("error", {"error": str(e)}, room=sid)


# Evento para listar sesiones (opcional)
@sio.event
async def list_sessions(sid, data):
    """Obtiene las sesiones de un usuario"""
    user_id = data.get("user_id")
    if not user_id:
        await sio.emit("error", {"error": "user_id requerido"}, room=sid)
        return
    try:
        sessions = await firebase_utils.get_user_sessions(user_id)
        await sio.emit("sessions_list", {"sessions": sessions}, room=sid)
    except Exception as e:
        await sio.emit("error", {"error": str(e)}, room=sid)


# Evento para cargar mensajes de una sesión (opcional)
@sio.event
async def load_messages(sid, data):
    """Carga los mensajes de una sesión con paginación"""
    session_id = data.get("session_id")
    if not session_id:
        await sio.emit("error", {"error": "session_id requerido"}, room=sid)
        return
    limit = data.get("limit")
    before = data.get("before")
    try:
        messages = await firebase_utils.get_session_messages(
            session_id, limit=limit, before=before
        )
        await sio.emit("messages_list", {"messages": messages}, room=sid)
    except Exception as e:
        await sio.emit("error", {"error": str(e)}, room=sid)
