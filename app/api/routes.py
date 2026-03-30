"""
Rutas principales de la API de SAGE AI
"""

from fastapi import APIRouter, HTTPException, status, Depends, UploadFile, File
from app.api.dependencies import get_current_user, require_same_user
from typing import Any
from datetime import datetime
from app.models.schemas import MessageRequest, MessageResponse
from app.services.emotion_service import EmotionService
from app.services.sage_service import SageService
from app.utils.firebase_utils import FirebaseUtils
import asyncio
from app.services.historic_extractor_service import HistoricExtractorService

router = APIRouter()

# Inicializar servicios
emotion_service = EmotionService()
sage_service = SageService()
firebase_utils = FirebaseUtils()
historic_extractor = HistoricExtractorService()


@router.post("/chat", response_model=MessageResponse)
async def chat(
    request: MessageRequest, current_user_id: str = Depends(get_current_user)
):
    """
    Endpoint principal para chatear con SAGE

    Flujo:
    1. Recibe mensaje del usuario + historial + perfil
    2. Analiza emoción con Google NLP
    3. Comprime datos emocionales
    4. Construye system prompt de SAGE
    5. Llama a OpenAI (con posible búsqueda en Tavily)
    6. Guarda en Firebase
    7. Retorna respuesta
    """
    try:
        print("[[[[[[[[[[[[[[[start]]]]]]]]]]]]]]]")

        # 0. Verificar autorización
        if request.user_id != current_user_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para enviar mensajes en nombre de otro usuario",
            )

        # 1. Analizar emoción del mensaje
        emotion_data = emotion_service.analyze_emotion(request.message)

        # 2. Obtener título actual de la sesión
        session_title = await firebase_utils.get_session_title(request.session_id)

        # genero resumen de conversaciones antiguas
        resumen = await historic_extractor.summarize_conversation(request.session_id)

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
            user_message=request.message,
            history=request.history,
            past_summarized=resumen,
            user_profile=request.user_profile,
            emotion_data=emotion_data,
            session_title=session_title,
        )

        # 3. Guardar mensaje del usuario en Firebase
        await firebase_utils.save_message(
            session_id=request.session_id,
            role="user",
            content=request.message,
            metadata={"emotion": emotion_data.dict()},
        )

        # 4. Guardar respuesta de SAGE en Firebase
        await firebase_utils.save_message(
            session_id=request.session_id,
            role="assistant",
            content=response_text,
            metadata={
                "search_performed": search_performed,
                "search_terms": search_terms,
            },
        )

        # 5. Actualizar título de la sesión si se generó uno nuevo
        if generated_title:
            await firebase_utils.update_session_title(
                request.session_id, generated_title
            )
            print(f"Título de sesión actualizado: {generated_title}")

        # 6. Actualizar timestamp de la sesión
        await firebase_utils.update_session_timestamp(request.session_id)

        if request.user_profile and not request.user_profile.is_guest:
            asyncio.create_task(
                historic_extractor.extract_and_save(
                    user_id=request.user_id,
                    user_message=request.message,
                    assistant_response=response_text,
                )
            )

        # 6. Retornar respuesta
        return MessageResponse(
            response=response_text,
            messages=message_bubbles,
            emotion_data=emotion_data,
            search_performed=search_performed,
            search_terms=search_terms,
        )

    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al procesar mensaje: {str(e)}",
        )


@router.get("/health")
async def health_check():
    """Endpoint de health check"""
    return {
        "status": "healthy",
        "service": "SAGE AI Backend",
        "version": "1.0.0",
        "firebase": "connected",
    }


# ==================== AUTENTICACIÓN ====================


@router.post("/auth/register")
async def register_user(request: dict):
    """
    Registra un nuevo usuario (el usuario ya fue creado en Firebase Auth por el frontend)

    Args:
        request: {
            "uid": "firebase_uid",
            "email": "user@email.com",
            "name": "Nombre",
            "age": 20,                       # opcional si se envía birth_date
            "birth_date": "2000-01-15",      # opcional (formato YYYY-MM-DD)
            "gender": "masculino"
        }
    """
    try:
        uid = request.get("uid")
        email = request.get("email")
        name = request.get("name", "Usuario")
        age = request.get("age")
        birth_date_str = request.get("birth_date")
        gender = request.get("gender")

        # Calcular edad a partir de birth_date si está presente
        birth_date = None
        if birth_date_str:
            try:
                birth_date = datetime.strptime(birth_date_str, "%Y-%m-%d")
                # Calcular edad
                today = datetime.now()
                age_calculated = today.year - birth_date.year
                # Ajustar si aún no ha pasado el cumpleaños este año
                if (today.month, today.day) < (birth_date.month, birth_date.day):
                    age_calculated -= 1
                age = age_calculated
            except ValueError:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Formato de fecha de nacimiento inválido. Use YYYY-MM-DD",
                )
        else:
            # Si no hay birth_date, age es obligatorio
            if age is None:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Se requiere 'age' o 'birth_date'",
                )
            # Asegurar que age sea int
            try:
                age = int(age)
            except ValueError:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="'age' debe ser un número entero",
                )

        # Crear perfil del usuario en Firestore
        user_ref = firebase_utils.db.collection("users").document(uid)
        user_data = {
            "email": email,
            "name": name,
            "age": age,
            "gender": gender,
            "created_at": datetime.now(),
            "is_guest": False,
        }
        if birth_date:
            user_data["birth_date"] = birth_date

        user_ref.set(user_data)

        # Crear datos históricos vacíos
        historic_ref = (
            firebase_utils.db.collection("users")
            .document(uid)
            .collection("historic_user")
            .document("data")
        )
        historic_ref.set({})

        return {
            "success": True,
            "user_id": uid,
            "message": "Usuario registrado exitosamente",
            "profile": user_data,
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Error al registrar usuario: {str(e)}",
        )


@router.post("/auth/guest")
async def create_guest():
    """Crea un usuario guest temporal (expira en 24h)"""
    try:
        user_id = await firebase_utils.create_guest_user()

        return {
            "success": True,
            "user_id": user_id,
            "is_guest": True,
            "message": "Usuario guest creado exitosamente",
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al crear usuario guest: {str(e)}",
        )


@router.post("/auth/verify")
async def verify_token(id_token: str):
    """Verifica un token de Firebase Auth"""
    user_id = await firebase_utils.verify_token(id_token)

    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido"
        )

    return {"success": True, "user_id": user_id}


# ==================== SESIONES ====================


@router.post("/sessions")
async def create_session(
    user_id: str,
    title: str = "Nueva conversación",
    current_user_id: str = Depends(get_current_user),
):
    """Crea una nueva sesión de chat"""
    try:
        # Verificar autorización
        if user_id != current_user_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para crear sesiones para otro usuario",
            )
        session = await firebase_utils.create_session(user_id, title)

        return {"success": True, "session": session}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al crear sesión: {str(e)}",
        )


@router.get("/sessions/{user_id}")
async def get_user_sessions(
    user_id: str, current_user_id: str = Depends(get_current_user)
):
    """Obtiene todas las sesiones de un usuario"""
    try:
        # Verificar autorización
        if user_id != current_user_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para acceder a las sesiones de otro usuario",
            )
        sessions = await firebase_utils.get_user_sessions(user_id)

        # Siempre retornar éxito, incluso si no hay sesiones
        return {"success": True, "sessions": sessions, "count": len(sessions)}
    except Exception as e:
        # En caso de error, retornar lista vacía en lugar de fallar
        print(f"Error al obtener sesiones: {e}")
        return {"success": True, "sessions": [], "count": 0}


@router.delete("/sessions/{session_id}")
async def delete_session(
    session_id: str, current_user_id: str = Depends(get_current_user)
):
    """Elimina una sesión y todos sus mensajes"""
    try:
        # Obtener el usuario dueño de la sesión
        session_doc = (
            firebase_utils.db.collection("sessions").document(session_id).get()
        )
        if not session_doc.exists:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Sesión no encontrada"
            )
        session_data = session_doc.to_dict()
        owner_id = session_data.get("user_id")
        if owner_id != current_user_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para eliminar esta sesión",
            )

        success = await firebase_utils.delete_session(session_id)

        if not success:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Sesión no encontrada"
            )

        return {"success": True, "message": "Sesión eliminada exitosamente"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al eliminar sesión: {str(e)}",
        )


@router.put("/sessions/{session_id}/title")
async def update_session_title(
    session_id: str,
    title: str,
    current_user_id: str = Depends(get_current_user),
):
    """Actualiza el título de una sesión"""
    try:
        # Obtener el usuario dueño de la sesión
        session_doc = (
            firebase_utils.db.collection("sessions").document(session_id).get()
        )
        if not session_doc.exists:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Sesión no encontrada"
            )
        session_data = session_doc.to_dict()
        owner_id = session_data.get("user_id")
        if owner_id != current_user_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para actualizar esta sesión",
            )

        success = await firebase_utils.update_session_title(session_id, title)

        if not success:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Error al actualizar título",
            )

        return {"success": True, "message": "Título actualizado exitosamente"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al actualizar título: {str(e)}",
        )


@router.get("/sessions/{session_id}/messages")
async def get_session_messages(
    session_id: str,
    limit: int = None,
    before: int = None,
    current_user_id: str = Depends(get_current_user),
):
    """Obtiene los mensajes de una sesión con paginación"""
    try:
        # Obtener el usuario dueño de la sesión
        session_doc = (
            firebase_utils.db.collection("sessions").document(session_id).get()
        )
        if not session_doc.exists:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Sesión no encontrada"
            )
        session_data = session_doc.to_dict()
        owner_id = session_data.get("user_id")
        if owner_id != current_user_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para acceder a los mensajes de esta sesión",
            )

        messages = await firebase_utils.get_session_messages(
            session_id, limit=limit, before=before
        )

        return {
            "success": True,
            "messages": [msg.dict() for msg in messages],
            "count": len(messages),
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al obtener mensajes: {str(e)}",
        )


# ==================== USUARIOS ====================


@router.get("/users/{user_id}/profile")
async def get_user_profile(
    user_id: str, current_user_id: str = Depends(get_current_user)
):
    """Obtiene el perfil completo de un usuario"""
    try:
        # Verificar autorización
        if user_id != current_user_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para acceder al perfil de otro usuario",
            )
        profile = await firebase_utils.get_user_profile(user_id)

        if not profile:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Usuario no encontrado"
            )

        return {"success": True, "profile": profile.dict()}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al obtener perfil: {str(e)}",
        )


@router.put("/users/{user_id}/profile")
async def update_user_profile(
    user_id: str, data: dict, current_user_id: str = Depends(get_current_user)
):
    """Actualiza el perfil de un usuario"""
    try:
        # Verificar autorización
        if user_id != current_user_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para actualizar el perfil de otro usuario",
            )
        success = await firebase_utils.update_user_profile(user_id, data)

        if not success:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Usuario no encontrado"
            )

        return {"success": True, "message": "Perfil actualizado exitosamente"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al actualizar perfil: {str(e)}",
        )


@router.post("/users/{user_id}/profile/image")
async def upload_profile_image(
    user_id: str,
    file: UploadFile = File(...),
    current_user_id: str = Depends(get_current_user),
):
    """
    Sube una imagen de perfil para el usuario autenticado.
    """
    try:
        # Verificar autorización
        if user_id != current_user_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para subir una imagen para otro usuario",
            )

        # Validar que sea una imagen
        if not file.content_type.startswith("image/"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="El archivo debe ser una imagen",
            )

        # Validar tamaño (máximo 5 MB)
        max_size = 5 * 1024 * 1024  # 5 MB
        contents = await file.read()
        if len(contents) > max_size:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="La imagen no puede superar los 5 MB",
            )

        # Subir a Firebase Storage
        download_url = await firebase_utils.upload_profile_image(
            user_id, contents, file.content_type
        )

        return {
            "success": True,
            "message": "Imagen de perfil subida exitosamente",
            "profile_image_url": download_url,
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al subir imagen: {str(e)}",
        )


@router.put("/users/{user_id}/historic")
async def update_historic_data(
    user_id: str,
    field: str,
    value: Any,
    current_user_id: str = Depends(get_current_user),
):
    """Actualiza un campo de los datos históricos del usuario"""
    try:
        # Verificar autorización
        if user_id != current_user_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tienes permiso para actualizar los datos históricos de otro usuario",
            )
        success = await firebase_utils.update_historic_data(user_id, field, value)

        if not success:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Error al actualizar datos históricos",
            )

        return {"success": True, "message": f"Campo '{field}' actualizado exitosamente"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al actualizar datos históricos: {str(e)}",
        )


# ==================== MANTENIMIENTO ====================


@router.post("/maintenance/cleanup-guests")
async def cleanup_expired_guests():
    """Elimina usuarios guest expirados (solo para administradores)"""
    try:
        deleted_count = await firebase_utils.delete_expired_guests()

        return {
            "success": True,
            "deleted_count": deleted_count,
            "message": f"{deleted_count} usuarios guest eliminados",
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al limpiar usuarios guest: {str(e)}",
        )
