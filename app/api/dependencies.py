"""
Dependencias de autenticación y autorización para endpoints REST.
"""

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from app.utils.firebase_utils import FirebaseUtils

firebase_utils = FirebaseUtils()
security = HTTPBearer()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> str:
    """
    Extrae y verifica el token de Firebase del header Authorization.
    Devuelve el user_id (uid) del usuario autenticado.
    """
    token = credentials.credentials
    user_id = await firebase_utils.verify_token(token)
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido o expirado"
        )
    return user_id


async def require_same_user(
    user_id: str, current_user_id: str = Depends(get_current_user)
):
    """
    Verifica que el user_id proporcionado coincida con el usuario autenticado.
    Útil para endpoints donde el usuario solo puede acceder a sus propios recursos.
    """
    if user_id != current_user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No tienes permiso para acceder a este recurso",
        )
    return current_user_id
