"""
Servicio de búsqueda usando Tavily API
"""
from typing import List, Dict, Any, Optional
import httpx
from app.config import settings


class SearchService:
    """Servicio para buscar información con Tavily"""
    
    def __init__(self):
        """Inicializa el servicio de búsqueda"""
        self.api_key = settings.TAVILY_API_KEY
        self.base_url = "https://api.tavily.com/search"
    
    async def search_terms(self, terms: List[str]) -> Dict[str, str]:
        """
        Busca información sobre términos desconocidos
        
        Args:
            terms: Lista de términos a buscar
            
        Returns:
            Diccionario con término -> resumen de búsqueda
        """
        results = {}
        
        async with httpx.AsyncClient() as client:
            for term in terms:
                try:
                    result = await self._search_single_term(client, term)
                    results[term] = result
                except Exception as e:
                    # Si falla la búsqueda, marcar como no encontrado
                    results[term] = f"[Búsqueda falló: {str(e)}]"
        
        return results
    
    async def _search_single_term(self, client: httpx.AsyncClient, term: str) -> str:
        """
        Busca un término individual
        
        Args:
            client: Cliente HTTP
            term: Término a buscar
            
        Returns:
            Resumen de la búsqueda
        """
        # TODO: Integrar Tavily API cuando esté lista
        # Por ahora, retorna un placeholder
        
        payload = {
            "api_key": self.api_key,
            "query": term,
            "search_depth": "basic",
            "max_results": 3,
            "include_answer": True
        }
        
        try:
            response = await client.post(self.base_url, json=payload, timeout=10.0)
            response.raise_for_status()
            data = response.json()
            
            # Extraer respuesta o resultados
            if "answer" in data and data["answer"]:
                return data["answer"]
            elif "results" in data and len(data["results"]) > 0:
                # Concatenar los primeros resultados
                summaries = [r.get("content", "")[:200] for r in data["results"][:2]]
                return " | ".join(summaries)
            else:
                return f"[No se encontró información sobre '{term}']"
                
        except httpx.HTTPError as e:
            return f"[Error en búsqueda: {str(e)}]"
        except Exception as e:
            return f"[Error inesperado: {str(e)}]"
