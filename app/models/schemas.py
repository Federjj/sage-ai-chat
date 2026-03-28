"""
Esquemas Pydantic para SAGE AI
"""

from typing import Optional, List, Dict, Any, Union
from datetime import datetime
from pydantic import BaseModel, Field


class ChatMessage(BaseModel):
    """Mensaje individual en el chat"""

    role: str = Field(..., description="'user' o 'assistant'")
    content: str = Field(..., description="Contenido del mensaje")
    created_at: Optional[datetime] = None
    order: Optional[int] = None

    class Config:
        json_schema_extra = {
            "example": {
                "role": "user",
                "content": "Hola SAGE, ¿cómo estás?",
                "order": 1,
            }
        }


class EmotionData(BaseModel):
    """Datos de emoción comprimidos de Google NLP"""

    score: float = Field(..., description="Sentimiento: -1 (negativo) a 1 (positivo)")
    magnitude: float = Field(..., description="Intensidad emocional: 0 a infinito")
    mood: str = Field(..., description="Descripción textual del estado de ánimo")
    top_entities: List[Dict[str, Any]] = Field(
        default_factory=list, description="Top 4 entidades por relevancia"
    )

    class Config:
        json_schema_extra = {
            "example": {
                "score": -0.3,
                "magnitude": 0.8,
                "mood": "ligeramente negativo con intensidad moderada",
                "top_entities": [{"name": "examen", "type": "EVENT", "salience": 0.8}],
            }
        }


class HistoricUserData(BaseModel):
    """Datos históricos del usuario (extraídos de conversaciones)"""

    # Campos básicos
    nombre_del_usuario: Optional[str] = None
    nickname_del_usuario: Optional[str] = None
    edad_del_usuario: Optional[int] = None
    genero_del_usuario: Optional[str] = None
    pais_del_usuario: Optional[str] = None
    ciudad_del_usuario: Optional[str] = None
    direccion_del_usuario: Optional[str] = None

    # Estudios y trabajo
    estudios_del_usuario: Optional[str] = None  # carrera/universidad
    grado_instruccion_del_usuario: Optional[str] = None
    trabajo_del_usuario: Optional[str] = None

    # Información personal y autopercepción
    informacion_personal_del_usuario: Optional[str] = None
    autopercepcion_del_usuario: Optional[str] = None
    status_social_del_usuario: Optional[str] = None

    # Relaciones
    amigos_del_usuario: Optional[str] = None  # descripción
    familiares_del_usuario: Optional[List[Dict[str, str]]] = (
        None  # nombre, parentesco, ocupacion
    )
    novia: Optional[List[Dict[str, Any]]] = (
        None  # lista de objetos con múltiples campos
    )
    familia_de_novia: Optional[List[Dict[str, str]]] = (
        None  # nombre, parentesco, ocupacion
    )
    esposa_del_usuario: Optional[Dict[str, str]] = None  # nombre, estado
    hijos_del_usuario: Optional[List[Dict[str, Union[str, int]]]] = (
        None  # nombre, edad, genero
    )

    # Aspectos psicológicos y emocionales
    pensamiento_del_usuario: Optional[str] = None
    ideologias_del_usuario: Optional[List[str]] = None
    temas_sensibles_del_usuario: Optional[List[str]] = None
    valores_del_usuario: Optional[List[str]] = None
    ideales_del_usuario: Optional[List[str]] = None
    creencias_del_usuario: Optional[List[str]] = None
    prejuicios_del_usuario: Optional[List[str]] = None
    temperamento_del_usuario: Optional[str] = None
    rasgos_destacables_del_usuario: Optional[List[str]] = None
    fortalezas_del_usuario: Optional[List[str]] = None
    debilidades_del_usuario: Optional[List[str]] = None
    aspiraciones_del_usuario: Optional[List[str]] = None
    motivaciones_del_usuario: Optional[List[str]] = None
    prioridades_del_usuario: Optional[List[str]] = None
    atributos_del_usuario: Optional[List[str]] = None
    estilo_del_usuario: Optional[str] = None

    # Gustos y preferencias
    gustos_del_usuario: Optional[List[str]] = None
    gustos_comicos_del_usuario: Optional[List[str]] = None
    filias_del_usuario: Optional[List[str]] = None
    disgustos_del_usuario: Optional[List[str]] = None
    aversiones_del_usuario: Optional[List[str]] = None

    # Miedos y traumas
    miedos_del_usuario: Optional[List[str]] = None
    fobias_del_usuario: Optional[List[str]] = None
    traumas_del_usuario: Optional[List[str]] = None
    incomodidades_del_usuario: Optional[List[str]] = None
    penas_del_usuario: Optional[List[str]] = None

    # Metas y proyectos
    metas_del_usuario: Optional[List[str]] = None
    proyectos_del_usuario: Optional[List[str]] = None
    suenos_del_usuario: Optional[List[str]] = None
    aspiraciones_del_usuario: Optional[List[str]] = (
        None  # repetido? ya está arriba, pero lo dejamos
    )

    # Problemas y limitaciones
    problemas_del_usuario: Optional[List[str]] = None

    # Salud y físico
    estado_salud_del_usuario: Optional[str] = None
    medicamentos_del_usuario: Optional[List[str]] = None
    estatura_del_usuario: Optional[float] = None
    complexion_fisica_del_usuario: Optional[str] = None
    tono_piel_del_usuario: Optional[str] = None
    raza_del_usuario: Optional[str] = None

    # Habilidades y vicios
    habilidades_del_usuario: Optional[List[str]] = None
    vicios_del_usuario: Optional[List[str]] = None
    virtudes_del_usuario: Optional[List[str]] = None

    # Posesiones y entorno
    pertenencias_del_usuario: Optional[List[str]] = None
    rutina_del_usuario: Optional[str] = None

    # Recuerdos y vivencias
    recuerdos_importantes_del_usuario: Optional[List[str]] = None
    anecdotas_memorables_del_usuario: Optional[List[str]] = None
    vivencias_del_usuario: Optional[List[str]] = None

    # Vínculos y raíces
    vinculos_del_usuario: Optional[List[str]] = None
    raices_del_usuario: Optional[str] = None
    legado_del_usuario: Optional[str] = None

    # Comportamientos y manías
    manias_del_usuario: Optional[List[str]] = None
    pretensiones_del_usuario: Optional[List[str]] = None

    # Potencial y esencia
    potencial_del_usuario: Optional[str] = None
    esencia_del_usuario: Optional[str] = None
    paradojas_del_usuario: Optional[List[str]] = None

    # Estado amoroso
    enamoramiento_del_usuario: Optional[str] = None


class UserProfile(BaseModel):
    """Perfil del usuario"""

    user_id: str
    name: Optional[str] = None
    gender: Optional[str] = None
    age: Optional[int] = None
    birth_date: Optional[datetime] = None
    profile_image_url: Optional[str] = None
    is_guest: bool = False
    historic_data: Optional[HistoricUserData] = None

    class Config:
        json_schema_extra = {
            "example": {
                "user_id": "user_123",
                "name": "Carlos",
                "gender": "masculino",
                "age": 21,
                "birth_date": "2000-01-15",
                "profile_image_url": "https://example.com/image.jpg",
                "is_guest": False,
            }
        }


class MessageRequest(BaseModel):
    """Request para enviar un mensaje a SAGE"""

    user_id: str = Field(..., description="ID del usuario")
    session_id: str = Field(..., description="ID de la sesión actual")
    message: str = Field(..., description="Mensaje del usuario")
    history: Optional[List[ChatMessage]] = Field(
        default_factory=list, description="Historial de mensajes (últimos 10)"
    )
    user_profile: Optional[UserProfile] = None

    class Config:
        json_schema_extra = {
            "example": {
                "user_id": "user_123",
                "session_id": "session_456",
                "message": "Hola SAGE, estoy estresado por los exámenes",
                "history": [],
                "user_profile": {"user_id": "user_123", "name": "Carlos", "age": 21},
            }
        }


class MessageResponse(BaseModel):
    """Respuesta de SAGE"""

    response: str = Field(..., description="Respuesta completa de SAGE")
    messages: List[str] = Field(
        ..., description="Respuesta dividida en burbujas de mensaje"
    )
    emotion_data: Optional[EmotionData] = None
    search_performed: bool = Field(
        default=False, description="Si se realizó búsqueda con Tavily"
    )
    search_terms: Optional[List[str]] = None

    class Config:
        json_schema_extra = {
            "example": {
                "response": "Uff, los exámenes siempre estresan 😅 ¿Cuál te tiene más preocupado?",
                "messages": [
                    "Uff, los exámenes siempre estresan 😅",
                    "¿Cuál te tiene más preocupado?",
                ],
                "emotion_data": {
                    "score": -0.3,
                    "magnitude": 0.8,
                    "mood": "ligeramente negativo con intensidad moderada",
                    "top_entities": [],
                },
                "search_performed": False,
            }
        }
