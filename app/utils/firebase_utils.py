"""
Utilidades para Firebase - IMPLEMENTADO
"""

from typing import Optional, List, Dict, Any
from datetime import datetime, timedelta
import firebase_admin
from firebase_admin import credentials, firestore, auth, storage
from app.models.schemas import UserProfile, ChatMessage, HistoricUserData
from app.config import settings


class FirebaseUtils:
    """
    Utilidades para interactuar con Firebase
    Implementa todas las operaciones CRUD para usuarios, sesiones y mensajes
    """

    _instance = None
    _initialized = False

    def __new__(cls):
        """Singleton para evitar múltiples inicializaciones de Firebase"""
        if cls._instance is None:
            cls._instance = super(FirebaseUtils, cls).__new__(cls)
        return cls._instance

    def __init__(self):
        """Inicializa el cliente de Firebase (solo una vez)"""
        if not FirebaseUtils._initialized:
            try:
                # Verificar si ya está inicializado
                firebase_admin.get_app()
            except ValueError:
                # No está inicializado, inicializar ahora
                cred = credentials.Certificate(settings.FIREBASE_CREDENTIALS_PATH)
                firebase_admin.initialize_app(cred)

            self.db = firestore.client()
            self.auth = auth
            self.storage_bucket = storage.bucket("sage-model.firebasestorage.app")
            FirebaseUtils._initialized = True

    # ==================== USUARIOS ====================

    async def create_user(
        self, email: str, password: str, name: str, last_name: str, birth_date: datetime
    ) -> str:
        """
        Crea un nuevo usuario en Firebase Auth y Firestore

        Args:
            email: Email del usuario
            password: Contraseña
            name: Nombre
            last_name: Apellido
            birth_date: Fecha de nacimiento

        Returns:
            user_id del usuario creado
        """
        # Crear usuario en Firebase Auth
        user = self.auth.create_user(
            email=email, password=password, display_name=f"{name} {last_name}"
        )

        # Calcular edad
        today = datetime.now()
        age = (
            today.year
            - birth_date.year
            - ((today.month, today.day) < (birth_date.month, birth_date.day))
        )

        # Crear documento en Firestore
        user_data = {
            "name": name,
            "last_name": last_name,
            "email": email,
            "age": age,
            "birth_date": birth_date,
            "created_at": firestore.SERVER_TIMESTAMP,
            "display_name": f"{name} {last_name}",
            "is_guest": False,
        }

        self.db.collection("users").document(user.uid).set(user_data)

        return user.uid

    async def create_guest_user(self) -> str:
        """
        Crea un usuario guest temporal (expira en 24h)

        Returns:
            user_id del guest creado
        """
        # Crear usuario anónimo en Firebase Auth
        user = self.auth.create_user()

        # Calcular fecha de expiración
        expires_at = datetime.now() + timedelta(hours=settings.GUEST_EXPIRATION_HOURS)

        # Crear documento en Firestore
        user_data = {
            "is_guest": True,
            "created_at": firestore.SERVER_TIMESTAMP,
            "expires_at": expires_at,
            "display_name": f"Guest_{user.uid[:8]}",
        }

        self.db.collection("users").document(user.uid).set(user_data)

        return user.uid

    async def get_user_profile(self, user_id: str) -> Optional[UserProfile]:
        """
        Obtiene el perfil de un usuario

        Args:
            user_id: ID del usuario

        Returns:
            UserProfile o None si no existe
        """
        # Obtener documento del usuario
        user_doc = self.db.collection("users").document(user_id).get()

        if not user_doc.exists:
            return None

        user_data = user_doc.to_dict()

        # Obtener datos históricos
        historic_data = await self.get_historic_data(user_id)

        # Construir UserProfile
        return UserProfile(
            user_id=user_id,
            name=user_data.get("name"),
            gender=user_data.get("gender"),
            age=user_data.get("age"),
            birth_date=user_data.get("birth_date"),
            profile_image_url=user_data.get("profile_image_url"),
            is_guest=user_data.get("is_guest", False),
            historic_data=historic_data,
        )

    async def update_user_profile(self, user_id: str, data: Dict[str, Any]) -> bool:
        """
        Actualiza el perfil de un usuario

        Args:
            user_id: ID del usuario
            data: Datos a actualizar

        Returns:
            True si fue exitoso
        """
        try:
            self.db.collection("users").document(user_id).update(data)
            return True
        except Exception:
            return False

    async def upload_profile_image(
        self, user_id: str, file_content: bytes, content_type: str = "image/jpeg"
    ) -> str:
        """
        Sube una imagen de perfil a Firebase Storage y actualiza el perfil del usuario con la URL.

        Args:
            user_id: ID del usuario
            file_content: Contenido binario del archivo
            content_type: Tipo MIME (por defecto image/jpeg)

        Returns:
            URL pública de descarga de la imagen

        Raises:
            Exception: Si la subida falla
        """
        try:
            # Crear blob en Storage: profile_images/{user_id}
            blob = self.storage_bucket.blob(f"profile_images/{user_id}")
            # Subir contenido
            blob.upload_from_string(
                file_content,
                content_type=content_type,
            )
            # Hacer público (opcional, pero necesario para acceso directo)
            blob.make_public()
            # Obtener URL pública
            download_url = blob.public_url
            # Actualizar perfil del usuario con la nueva URL
            await self.update_user_profile(user_id, {"profile_image_url": download_url})
            return download_url
        except Exception as e:
            # Relanzar excepción para manejo en el endpoint
            raise e

    async def delete_expired_guests(self) -> int:
        """
        Elimina usuarios guest que hayan expirado

        Returns:
            Cantidad de usuarios eliminados
        """
        now = datetime.now()
        deleted_count = 0

        # Buscar usuarios guest expirados
        expired_guests = (
            self.db.collection("users")
            .where("is_guest", "==", True)
            .where("expires_at", "<", now)
            .stream()
        )

        for guest_doc in expired_guests:
            user_id = guest_doc.id

            # Eliminar sesiones del usuario
            sessions = (
                self.db.collection("sessions").where("user_id", "==", user_id).stream()
            )
            for session in sessions:
                await self.delete_session(session.id)

            # Eliminar usuario de Auth
            try:
                self.auth.delete_user(user_id)
            except Exception:
                pass  # Usuario puede no existir en Auth

            # Eliminar documento del usuario
            self.db.collection("users").document(user_id).delete()
            deleted_count += 1

        return deleted_count

    # ==================== SESIONES ====================

    async def create_session(
        self, user_id: str, title: str = "Nueva conversación"
    ) -> Dict[str, Any]:
        """
        Crea una nueva sesión de chat

        Args:
            user_id: ID del usuario
            title: Título de la sesión

        Returns:
            Dict con los datos de la sesión creada, incluyendo session_id, title,
            user_id, created_at, last_message_at, lastMessage (vacío) y updatedAt.
        """
        session_data = {
            "user_id": user_id,
            "title": title,
            "created_at": firestore.SERVER_TIMESTAMP,
            "last_message_at": firestore.SERVER_TIMESTAMP,
        }

        # Crear documento y obtener referencia
        session_ref = self.db.collection("sessions").document()
        session_ref.set(session_data)

        # Recuperar el documento creado para obtener los timestamps generados por el servidor
        session_doc = session_ref.get()
        if session_doc.exists:
            session_data = session_doc.to_dict()
            session_data["session_id"] = session_ref.id
            # Agregar campos lastMessage y updatedAt compatibles con get_user_sessions
            session_data["lastMessage"] = ""
            # Usar last_message_at si está disponible, sino created_at
            timestamp = session_data.get(
                "last_message_at", session_data.get("created_at")
            )
            if timestamp:
                session_data["updatedAt"] = (
                    timestamp.isoformat()
                    if hasattr(timestamp, "isoformat")
                    else str(timestamp)
                )
            else:
                session_data["updatedAt"] = None
            return session_data
        else:
            # Fallback (no debería ocurrir)
            return {
                "session_id": session_ref.id,
                "user_id": user_id,
                "title": title,
                "created_at": None,
                "last_message_at": None,
                "lastMessage": "",
                "updatedAt": None,
            }

    async def get_user_sessions(self, user_id: str) -> List[Dict[str, Any]]:
        """
        Obtiene todas las sesiones de un usuario

        Args:
            user_id: ID del usuario

        Returns:
            Lista de sesiones con últimos mensajes y timestamps
        """
        try:
            # Simplificar query - solo filtrar por user_id sin ordenar
            # (evita necesidad de índice compuesto en Firestore)
            sessions = (
                self.db.collection("sessions").where("user_id", "==", user_id).stream()
            )

            result = []
            for session in sessions:
                session_data = session.to_dict()
                session_data["session_id"] = session.id

                # Obtener el último mensaje de la sesión (orden descendente por "order")
                last_message_query = (
                    self.db.collection("sessions")
                    .document(session.id)
                    .collection("messages")
                    .order_by("order", direction=firestore.Query.DESCENDING)
                    .limit(1)
                    .stream()
                )
                last_message = None
                last_message_created_at = None
                for msg in last_message_query:
                    last_message = msg.to_dict()
                    last_message_created_at = last_message.get("created_at")
                    break

                # Agregar campos adicionales esperados por el frontend
                session_data["lastMessage"] = (
                    last_message.get("content", "") if last_message else ""
                )
                # Usar created_at del último mensaje, o last_message_at de la sesión, o created_at de la sesión
                if last_message_created_at:
                    session_data["updatedAt"] = (
                        last_message_created_at.isoformat()
                        if hasattr(last_message_created_at, "isoformat")
                        else str(last_message_created_at)
                    )
                else:
                    # Fallback a last_message_at o created_at de la sesión
                    timestamp = session_data.get(
                        "last_message_at", session_data.get("created_at")
                    )
                    if timestamp:
                        session_data["updatedAt"] = (
                            timestamp.isoformat()
                            if hasattr(timestamp, "isoformat")
                            else str(timestamp)
                        )
                    else:
                        session_data["updatedAt"] = None

                result.append(session_data)

            # Ordenar en Python en lugar de Firestore
            result.sort(
                key=lambda x: x.get("last_message_at", x.get("created_at")),
                reverse=True,
            )

            return result
        except Exception as e:
            print(f"Error obteniendo sesiones: {e}")
            # Si hay error, retornar lista vacía en lugar de fallar
            return []

    async def delete_session(self, session_id: str) -> bool:
        """
        Elimina una sesión y todos sus mensajes

        Args:
            session_id: ID de la sesión

        Returns:
            True si fue exitoso
        """
        try:
            # Eliminar todos los mensajes de la sesión
            messages = (
                self.db.collection("sessions")
                .document(session_id)
                .collection("messages")
                .stream()
            )
            for message in messages:
                message.reference.delete()

            # Eliminar la sesión
            self.db.collection("sessions").document(session_id).delete()
            return True
        except Exception:
            return False

    async def update_session_timestamp(self, session_id: str) -> bool:
        """
        Actualiza el timestamp de última actividad de una sesión

        Args:
            session_id: ID de la sesión

        Returns:
            True si fue exitoso
        """
        try:
            self.db.collection("sessions").document(session_id).update(
                {"last_message_at": firestore.SERVER_TIMESTAMP}
            )
            return True
        except Exception:
            return False

    async def update_session_title(self, session_id: str, title: str) -> bool:
        """
        Actualiza el título de una sesión

        Args:
            session_id: ID de la sesión
            title: Nuevo título

        Returns:
            True si fue exitoso
        """
        try:
            self.db.collection("sessions").document(session_id).update({"title": title})
            return True
        except Exception:
            return False

    async def get_session_title(self, session_id: str) -> Optional[str]:
        """
        Obtiene el título actual de una sesión

        Args:
            session_id: ID de la sesión

        Returns:
            Título de la sesión, o None si no existe
        """
        try:
            doc = self.db.collection("sessions").document(session_id).get()
            if doc.exists:
                return doc.to_dict().get("title")
            return None
        except Exception:
            return None

    # ==================== MENSAJES ====================

    async def save_message(
        self,
        session_id: str,
        role: str,
        content: str,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> str:
        """
        Guarda un mensaje en una sesión

        Args:
            session_id: ID de la sesión
            role: 'user' o 'assistant'
            content: Contenido del mensaje
            metadata: Metadatos adicionales

        Returns:
            message_id
        """
        # Obtener el último order de la sesión
        messages = (
            self.db.collection("sessions")
            .document(session_id)
            .collection("messages")
            .order_by("order", direction=firestore.Query.DESCENDING)
            .limit(1)
            .stream()
        )

        last_order = 0
        for msg in messages:
            last_order = msg.to_dict().get("order", 0)

        # Crear mensaje
        message_data = {
            "role": role,
            "content": content,
            "created_at": firestore.SERVER_TIMESTAMP,
            "metadata": metadata or {},
            "order": last_order + 1,
        }

        # Guardar mensaje
        message_ref = (
            self.db.collection("sessions")
            .document(session_id)
            .collection("messages")
            .document()
        )
        message_ref.set(message_data)

        # Actualizar timestamp de la sesión
        await self.update_session_timestamp(session_id)

        return message_ref.id

    async def get_session_messages(
        self,
        session_id: str,
        limit: Optional[int] = None,
        before: Optional[int] = None,
    ) -> List[ChatMessage]:
        """
        Obtiene los mensajes de una sesión con paginación.

        Args:
            session_id: ID de la sesión
            limit: Límite de mensajes a devolver (por defecto 30 si before está presente)
            before: Obtener mensajes con order estrictamente menor a este valor (exclusivo).
                Si es None, se devuelven los mensajes más recientes.

        Returns:
            Lista de ChatMessage en orden ascendente (más antiguos primero).
        """
        from google.cloud import firestore

        DEFAULT_LIMIT = 30

        # Construir consulta base
        messages_ref = (
            self.db.collection("sessions").document(session_id).collection("messages")
        )

        if before is not None:
            # Validar before
            if before <= 1:
                return []
            # Consulta: order < before, orden descendente para obtener los más recientes antes de before
            query = messages_ref.order_by(
                "order", direction=firestore.Query.DESCENDING
            ).where("order", "<", before)
            # Si no se especifica limit, usar un límite por defecto
            effective_limit = limit if limit is not None else DEFAULT_LIMIT
            query = query.limit(effective_limit)
        else:
            # Sin before: obtener los mensajes más recientes (mayor order)
            if limit is None:
                # Sin límite: todos en orden ascendente
                query = messages_ref.order_by(
                    "order", direction=firestore.Query.ASCENDING
                )
                effective_limit = None
            else:
                # Con límite: obtener los últimos 'limit' mensajes (orden descendente y luego invertir)
                query = messages_ref.order_by(
                    "order", direction=firestore.Query.DESCENDING
                ).limit(limit)
                effective_limit = limit

        # Ejecutar consulta
        if effective_limit is None:
            # Sin límite, stream directo
            message_stream = query.stream()
        else:
            # Con límite, ya limitado
            message_stream = query.stream()

        # Recoger resultados
        messages = []
        for msg in message_stream:
            msg_data = msg.to_dict()
            messages.append(
                {
                    "doc": msg,
                    "order": msg_data.get("order", 0),
                    "role": msg_data["role"],
                    "content": msg_data["content"],
                    "created_at": msg_data.get("created_at"),
                }
            )

        # Si usamos orden descendente (before presente o limit sin before), invertir para obtener orden ascendente
        if before is not None or (limit is not None and before is None):
            messages.sort(key=lambda x: x["order"])

        # Construir resultado final
        result = []
        for m in messages:
            result.append(
                ChatMessage(
                    role=m["role"],
                    content=m["content"],
                    created_at=m["created_at"],
                    order=m["order"],
                )
            )

        return result

    # ==================== SUMMARIZE ====================

    async def create_summarize(
        self,
        session_id: str,
        content: str,
    ) -> str:
        """
        Crea un nuevo resumen en una sesión

        Args:
            session_id: ID de la sesión
            content: Contenido del resumen

        Returns:
            summarize_id
        """
        
        # Crear resumen
        summarize_data = {
            "content": content,
            "created_at": firestore.SERVER_TIMESTAMP,
            "iteration": 0,
        }

        # Guardar resumen
        summarize_ref = (
            self.db.collection("sessions")
            .document(session_id)
            .collection("summarize")
            .document()
        )
        summarize_ref.set(summarize_data)

        return summarize_ref.id

    async def get_summarize(
        self,
        session_id: str,
    ) -> List[Dict[str, Any]]:
        """
        Obtiene todos los resúmenes de una sesión

        Args:
            session_id: ID de la sesión

        Returns:
            Lista de resúmenes con sus datos
        """
        try:
            summarizes = (
                self.db.collection("sessions")
                .document(session_id)
                .collection("summarize")
                .order_by("iteration", direction=firestore.Query.ASCENDING)
                .stream()
            )

            result = []
            for summary in summarizes:
                summary_data = summary.to_dict()
                summary_data["summarize_id"] = summary.id
                result.append(summary_data)

            return result
        except Exception as e:
            print(f"Error obteniendo resúmenes: {e}")
            return []

    async def update_summarize(
        self,
        session_id: str,
        summarize_id: str,
        content: str,
    ) -> bool:
        """
        Actualiza un resumen específico

        Args:
            session_id: ID de la sesión
            summarize_id: ID del resumen a actualizar
            content: Nuevo contenido del resumen

        Returns:
            True si fue exitoso
        """
        try:
            self.db.collection("sessions").document(session_id).collection("summarize").document(summarize_id).update({
                "content": content,
                "iteration": 0,
                "created_at": firestore.SERVER_TIMESTAMP
            })
            return True
        except Exception as e:
            print(f"Error actualizando resumen: {e}")
            return False
        
    async def update_summarize_iteration(
        self,
        session_id: str,
        summarize_id: str,
        iteration: int,
    ) -> bool:
        """
        Actualiza la iteración de un resumen específico

        Args:
            session_id: ID de la sesión
            summarize_id: ID del resumen a actualizar
            iteration: Nuevo valor de iteración

        Returns:
            True si fue exitoso
        """
        try:
            self.db.collection("sessions").document(session_id).collection("summarize").document(summarize_id).update({
                "iteration": iteration,
            })
            return True
        except Exception as e:
            print(f"Error actualizando iteración del resumen: {e}")
            return False

    async def delete_summarize(
        self,
        session_id: str,
    ) -> bool:
        """
        Elimina todos los resúmenes de una sesión

        Args:
            session_id: ID de la sesión

        Returns:
            True si fue exitoso
        """
        try:
            # Eliminar todos los resúmenes de la sesión
            summarizes = (
                self.db.collection("sessions")
                .document(session_id)
                .collection("summarize")
                .stream()
            )
            for summary in summarizes:
                summary.reference.delete()
            return True
        except Exception:
            return False

    # ==================== DATOS HISTÓRICOS ====================

    async def update_historic_data(self, user_id: str, field: str, value: Any) -> bool:
        """
        Actualiza un campo específico de los datos históricos del usuario

        Args:
            user_id: ID del usuario
            field: Campo a actualizar
            value: Valor nuevo

        Returns:
            True si fue exitoso
        """
        try:
            historic_ref = (
                self.db.collection("users")
                .document(user_id)
                .collection("historic_user")
                .document("data")
            )

            historic_ref.set({field: value}, merge=True)
            return True
        except Exception:
            return False

    async def get_historic_data(self, user_id: str) -> Optional[HistoricUserData]:
        """
        Obtiene todos los datos históricos de un usuario

        Args:
            user_id: ID del usuario

        Returns:
            HistoricUserData o None
        """
        historic_doc = (
            self.db.collection("users")
            .document(user_id)
            .collection("historic_user")
            .document("data")
            .get()
        )

        if not historic_doc.exists:
            return None

        data = historic_doc.to_dict()
        return HistoricUserData(**data)

    # ==================== AUTENTICACIÓN ====================

    async def verify_token(self, id_token: str) -> Optional[str]:
        """
        Verifica un token de Firebase Auth y retorna el user_id

        Args:
            id_token: Token de Firebase Auth

        Returns:
            user_id si es válido, None si no
        """
        try:
            decoded_token = self.auth.verify_id_token(id_token)
            return decoded_token["uid"]
        except Exception:
            return None

    async def get_user_by_email(self, email: str) -> Optional[str]:
        """
        Obtiene el user_id de un usuario por su email

        Args:
            email: Email del usuario

        Returns:
            user_id o None
        """
        try:
            user = self.auth.get_user_by_email(email)
            return user.uid
        except Exception:
            return None
