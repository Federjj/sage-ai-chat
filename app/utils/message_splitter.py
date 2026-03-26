"""
Utilidad para dividir respuestas de SAGE en burbujas de mensaje
"""
import re
from typing import List


def split_into_bubbles(text: str) -> List[str]:
    """
    Divide un texto en burbujas de mensaje basándose en puntuación
    
    Args:
        text: Texto completo de la respuesta
        
    Returns:
        Lista de strings, cada uno es una burbuja de mensaje
    """
    # Limpiar el texto
    text = text.strip()
    
    if not text:
        return []
    
    # Dividir por puntos, signos de interrogación y exclamación
    # Pero mantener los signos en cada fragmento
    # Regex: divide por . ! ? pero los mantiene
    sentences = re.split(r'([.!?])\s+', text)
    
    # Reconstruir las oraciones con su puntuación
    bubbles = []
    i = 0
    while i < len(sentences):
        if i + 1 < len(sentences) and sentences[i + 1] in '.!?':
            # Combinar la oración con su puntuación
            bubble = sentences[i] + sentences[i + 1]
            bubbles.append(bubble.strip())
            i += 2
        else:
            # Oración sin puntuación o última oración
            if sentences[i].strip():
                bubbles.append(sentences[i].strip())
            i += 1
    
    # Filtrar burbujas vacías
    bubbles = [b for b in bubbles if b and b not in '.!?']
    
    # Si no se pudo dividir bien, retornar el texto completo como una burbuja
    if not bubbles:
        return [text]
    
    return bubbles


def format_bubbles(bubbles: List[str]) -> List[str]:
    """
    Formatea las burbujas para asegurar que tengan puntuación correcta
    
    Args:
        bubbles: Lista de burbujas sin formatear
        
    Returns:
        Lista de burbujas formateadas
    """
    formatted = []
    
    for bubble in bubbles:
        bubble = bubble.strip()
        
        # Si la burbuja no termina en puntuación, agregar punto
        if bubble and not bubble[-1] in '.!?😀😁😂🤣😃😄😅😆😉😊😋😎😍😘🥰😗😙😚☺️🙂🤗🤩🤔🤨😐😑😶🙄😏😣😥😮🤐😯😪😫🥱😴😌😛😜😝🤤😒😓😔😕🙃🤑😲☹️🙁😖😞😟😤😢😭😦😧😨😩🤯😬😰😱🥵🥶😳🤪😵😡😠🤬😷🤒🤕🤢🤮🤧😇🤠🥳🥺🤥🤫🤭🧐🤓':
            # Verificar si ya tiene emoji al final
            has_emoji = bool(re.search(r'[\U0001F600-\U0001F64F\U0001F300-\U0001F5FF\U0001F680-\U0001F6FF\U0001F1E0-\U0001F1FF\U00002702-\U000027B0\U000024C2-\U0001F251]+$', bubble))
            
            if not has_emoji:
                bubble += '.'
        
        formatted.append(bubble)
    
    return formatted
