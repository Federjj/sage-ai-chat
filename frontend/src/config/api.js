import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

// Crear instancia de axios con configuración base
const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 120000, // 120 segundos de timeout (el backend puede ser muy lento)
});

// Interceptor para agregar token de autenticación
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('authToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Interceptor para manejar errores de respuesta
api.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('Error en solicitud API:', error.message, error.code);
    
    // Manejar timeout
    if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
      console.error('Timeout de solicitud - el backend no responde');
      // No redirigir a login, solo rechazar
      return Promise.reject(new Error('El servidor no responde. Verifica que el backend esté ejecutándose.'));
    }
    
    if (error.response?.status === 401) {
      // Token expirado o inválido
      localStorage.removeItem('authToken');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;
