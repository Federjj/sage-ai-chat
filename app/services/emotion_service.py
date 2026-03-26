"""
Servicio de análisis emocional usando Google Natural Language API
"""
import os
from typing import Dict, Any, List
from google.cloud import language_v1
from app.models.schemas import EmotionData
from app.config import settings


class EmotionService:
    """Servicio para analizar emociones con Google NLP"""
    
    def __init__(self):
        """Inicializa el cliente de Google Natural Language"""
        # Configurar credenciales
        os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = settings.GOOGLE_APPLICATION_CREDENTIALS
        self.client = language_v1.LanguageServiceClient()
    
    def analyze_emotion(self, text: str) -> EmotionData:
        """
        Analiza la emoción de un texto y retorna datos comprimidos
        
        Args:
            text: Texto a analizar
            
        Returns:
            EmotionData con score, magnitude, mood y top 4 entidades
        """
        # Crear documento
        document = language_v1.Document(
            content=text,
            type_=language_v1.Document.Type.PLAIN_TEXT,
            language="es"
        )
        
        # Analizar sentimiento
        sentiment_response = self.client.analyze_sentiment(
            request={"document": document}
        )
        sentiment = sentiment_response.document_sentiment
        
        # Analizar entidades
        entities_response = self.client.analyze_entities(
            request={"document": document}
        )
        
        # Comprimir datos de entidades (top 4 por salience)
        top_entities = []
        sorted_entities = sorted(
            entities_response.entities,
            key=lambda e: e.salience,
            reverse=True
        )[:4]
        
        for entity in sorted_entities:
            top_entities.append({
                "name": entity.name,
                "type": language_v1.Entity.Type(entity.type_).name,
                "salience": round(entity.salience, 3)
            })
        
        # Determinar mood textual
        mood = self._get_mood_description(sentiment.score, sentiment.magnitude)
        
        return EmotionData(
            score=round(sentiment.score, 2),
            magnitude=round(sentiment.magnitude, 2),
            mood=mood,
            top_entities=top_entities
        )
    
    def _get_mood_description(self, score: float, magnitude: float) -> str:
        """
        Convierte score y magnitude a descripción textual
        
        Args:
            score: Sentimiento (-1 a 1)
            magnitude: Intensidad (0 a infinito)
            
        Returns:
            Descripción del estado de ánimo
        """
        # Determinar polaridad
        if score > 0.25:
            polarity = "positivo"
        elif score < -0.25:
            polarity = "negativo"
        else:
            polarity = "neutral"
        
        # Determinar intensidad
        if magnitude > 1.5:
            intensity = "muy intenso"
        elif magnitude > 0.8:
            intensity = "intensidad moderada"
        elif magnitude > 0.3:
            intensity = "intensidad leve"
        else:
            intensity = "muy leve"
        
        return f"{polarity} con {intensity}"
