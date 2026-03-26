import io from 'socket.io-client';
import { getAuthToken } from '../utils/auth';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:8000';

/**
 * Servicio singleton para manejar conexiones Socket.IO.
 * Proporciona métodos para emitir y escuchar eventos del backend.
 */
class SocketService {
  constructor() {
    this.socket = null;
    this.connected = false;
    this.connecting = false;
    this.callbacks = {}; // Un solo callback por evento
  }

  /**
   * Conecta al servidor Socket.IO.
   * Si ya está conectado, no hace nada.
   */
  connect() {
    // Si ya está conectado, no hacer nada
    if (this.socket?.connected) {
      console.log('Socket ya conectado');
      return;
    }
    // Si existe un socket pero no está conectado (en proceso de conexión o reconexión)
    // no crear uno nuevo, permitir que los eventos manejen la reconexión.
    if (this.socket) {
      console.log('Socket ya existe pero no está conectado, esperando conexión...');
      return;
    }

    const token = getAuthToken();
    console.log('Conectando socket con token:', token ? 'presente' : 'ausente');
    this.connecting = true;
    this.socket = io(SOCKET_URL, {
      auth: token ? { token } : undefined,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
      randomizationFactor: 0.5,
    });

    this.socket.on('connect', () => {
      console.log('Socket conectado, ID:', this.socket.id);
      this.connected = true;
      this.connecting = false;
      this.emitListener('connect', { sid: this.socket.id });
    });

    this.socket.on('disconnect', (reason) => {
      console.log('Socket desconectado, razón:', reason);
      this.connected = false;
      this.connecting = false;
      this.emitListener('disconnect', { reason });
    });

    this.socket.on('connect_error', (error) => {
      console.error('Error de conexión socket:', error);
      this.connecting = false;
      this.emitListener('connect_error', error);
      
      // Detectar errores de autenticación
      const errorMessage = error.message?.toLowerCase() || '';
      if (errorMessage.includes('token') || errorMessage.includes('authentication') || errorMessage.includes('auth')) {
        console.warn('Error de autenticación en socket, emitiendo auth_error');
        this.emitListener('auth_error', error);
      }
    });

    // Eventos específicos de SAGE AI
    this.socket.on('connected', (data) => {
      console.log('Socket connected event:', data);
      this.emitListener('connected', data);
    });

    this.socket.on('assistant_bubble', (data) => {
      console.log('Evento assistant_bubble:', data);
      this.emitListener('assistant_bubble', data);
    });

    this.socket.on('assistant_complete', (data) => {
      console.log('Evento assistant_complete:', data);
      this.emitListener('assistant_complete', data);
    });

    this.socket.on('error', (data) => {
      console.error('Evento error desde backend:', data);
      this.emitListener('error', data);
    });

    this.socket.on('sessions_list', (data) => {
      this.emitListener('sessions_list', data);
    });

    this.socket.on('messages_list', (data) => {
      this.emitListener('messages_list', data);
    });
  }

  /**
   * Desconecta el socket.
   */
  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.connected = false;
    }
  }

  /**
   * Envía un evento al servidor.
   * @param {string} event Nombre del evento.
   * @param {any} data Datos a enviar.
   */
  emit(event, data) {
    if (!this.socket || !this.connected) {
      console.warn('Socket no conectado, intentando conectar...');
      this.connect();
      // Esperar un momento para que se establezca la conexión (simplificado)
      setTimeout(() => {
        if (this.socket?.connected) {
          this.socket.emit(event, data);
        } else {
          console.error('No se pudo conectar el socket, evento no enviado:', event);
        }
      }, 500);
      return;
    }
    this.socket.emit(event, data);
  }

  /**
   * Registra un listener para un evento.
   * @param {string} event Nombre del evento.
   * @param {Function} callback Función a ejecutar cuando llegue el evento.
   */
  on(event, callback) {
    // Eliminar callback anterior si existe
    const previous = this.callbacks[event];
    if (previous && this.socket) {
      this.socket.off(event, previous);
    }
    // Almacenar nuevo callback
    this.callbacks[event] = callback;
    // No registramos listener directamente en el socket porque ya hay listeners fijos
    // que llaman a emitListener, el cual ejecutará este callback.
  }

  /**
   * Elimina un listener específico.
   * @param {string} event Nombre del evento.
   * @param {Function} callback Función a remover.
   */
  off(event, callback) {
    // Solo eliminar si el callback almacenado coincide
    if (this.callbacks[event] === callback) {
      delete this.callbacks[event];
    }
    if (this.socket) {
      this.socket.off(event, callback);
    }
  }

  /**
   * Ejecuta todos los listeners registrados para un evento.
   * @private
   */
  emitListener(event, data) {
    const callback = this.callbacks[event];
    if (callback) {
      callback(data);
    }
  }

  /**
   * Verifica si el socket está conectado.
   * @returns {boolean}
   */
  isConnected() {
    return this.connected;
  }
}

// Exportar una instancia única (singleton)
const socketService = new SocketService();
export default socketService;