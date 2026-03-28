"""
SAGE AI - Backend Principal
Chatbot de acompañamiento emocional para estudiantes universitarios
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.api.routes import router
import socketio
from app.api.socket_io import sio

# Crear aplicación FastAPI
app = FastAPI(
    title="SAGE AI Backend",
    description="API para chatbot de acompañamiento emocional universitario",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# Configurar CORS para uso con socketIO
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Incluir rutas
app.include_router(router, tags=["SAGE AI"])

# Crear aplicación ASGI que combine FastAPI y Socket.IO
socket_app = socketio.ASGIApp(sio, app)
application = socket_app  # para uvicorn


@app.get("/")
async def root():
    """Endpoint raíz"""
    return {
        "message": "SAGE AI Backend está funcionando ",
        "version": "1.0.0",
        "docs": "/docs",
    }


@app.on_event("startup")
async def startup_event():
    """Evento de inicio de la aplicación"""
    print(" SAGE AI Backend iniciado")
    print(f" Documentación disponible en: /docs")
    print(f" Ambiente: {settings.ENVIRONMENT}")


@app.on_event("shutdown")
async def shutdown_event():
    """Evento de cierre de la aplicación"""
    print(" SAGE AI Backend detenido")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "app.main:application",
        host="0.0.0.0",
        port=8000,
        reload=True if settings.ENVIRONMENT == "development" else False,
    )
