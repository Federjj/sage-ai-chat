import api from '../config/api';

/**
 * Servicio para interactuar con el chat de SAGE
 */
class ChatService {
  /**
   * Enviar mensaje a SAGE
   */
  async sendMessage(sessionId, userId, message, history = [], userProfile = null) {
    try {
      const response = await api.post('/chat', {
        session_id: sessionId,
        user_id: userId,
        message: message,
        history: history,
        user_profile: userProfile
      });
      
      return response.data;
    } catch (error) {
      console.error('Error enviando mensaje:', error);
      throw error;
    }
  }

  /**
   * Crear nueva sesión de chat
   */
  async createSession(userId, title = 'Nueva conversación') {
    try {
      const response = await api.post('/sessions', null, {
        params: { user_id: userId, title }
      });
      // El backend devuelve { success: true, session: {...} }
      return response.data.session;
    } catch (error) {
      console.error('Error creando sesión:', error);
      throw error;
    }
  }

  /**
   * Obtener todas las sesiones del usuario
   */
  async getUserSessions(userId) {
    try {
      const response = await api.get(`/sessions/${userId}`);
      // El backend devuelve { success: true, sessions: [...] }
      return response.data.sessions || [];
    } catch (error) {
      console.error('Error obteniendo sesiones:', error);
      return []; // Retornar array vacío en caso de error
    }
  }

  /**
   * Obtener mensajes de una sesión
   */
  async getSessionMessages(sessionId, limit = null, before = null) {
    try {
      const params = {};
      if (limit !== null) params.limit = limit;
      if (before !== null) params.before = before;
      const response = await api.get(`/sessions/${sessionId}/messages`, { params });
      return response.data;
    } catch (error) {
      console.error('Error obteniendo mensajes:', error);
      throw error;
    }
  }

  /**
   * Eliminar sesión
   */
  async deleteSession(sessionId) {
    try {
      const response = await api.delete(`/sessions/${sessionId}`);
      return response.data;
    } catch (error) {
      console.error('Error eliminando sesión:', error);
      throw error;
    }
  }

  /**
   * Actualizar título de una sesión
   */
  async updateSessionTitle(sessionId, title) {
    try {
      const response = await api.put(`/sessions/${sessionId}/title`, null, {
        params: { title }
      });
      return response.data;
    } catch (error) {
      console.error('Error actualizando título de sesión:', error);
      throw error;
    }
  }

  /**
   * Actualizar datos históricos del usuario
   */
  async updateHistoricData(userId, field, value) {
    try {
      const response = await api.put(`/users/${userId}/historic`, null, {
        params: { field, value }
      });
      return response.data;
    } catch (error) {
      console.error('Error actualizando datos históricos:', error);
      throw error;
    }
  }
}

export default new ChatService();
