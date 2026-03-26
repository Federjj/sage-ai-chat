import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  onIdTokenChanged,
  GoogleAuthProvider,
  signInWithPopup
} from 'firebase/auth';
import { auth } from '../config/firebase';
import api from '../config/api';

/**
 * Servicio de autenticación con Firebase
 */
class AuthService {
  /**
   * Registrar nuevo usuario con email y contraseña
   */
  async register(email, password, userData) {
    try {
      // Crear usuario en Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      
      // Obtener token de Firebase
      const token = await user.getIdToken();
      
      // Registrar usuario en el backend
      const response = await api.post('/auth/register', {
        uid: user.uid,
        email: user.email,
        ...userData
      });
      
      // Guardar token en localStorage
      localStorage.setItem('authToken', token);
      
      return {
        user,
        profile: response.data
      };
    } catch (error) {
      console.error('Error en registro:', error);
      throw error;
    }
  }

  /**
   * Iniciar sesión con email y contraseña
   */
  async login(email, password) {
    try {
      console.log('Iniciando login con Firebase...');
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      console.log('Usuario de Firebase autenticado:', user.uid);
      
      // Obtener token
      const token = await user.getIdToken();
      console.log('Token de Firebase obtenido:', token ? 'SI' : 'NO');
      localStorage.setItem('authToken', token);
      console.log('Token guardado en localStorage');
      
      // Obtener perfil del usuario desde el backend
      console.log('Solicitando perfil al backend...');
      const profile = await this.getUserProfile(user.uid);
      console.log('Perfil obtenido:', profile);
      
      return {
        user,
        profile
      };
    } catch (error) {
      console.error('Error en login:', error);
      // Si es un error de red/timeout, agregar más detalles
      if (error.code === 'auth/network-request-failed' || error.message.includes('network')) {
        console.error('Error de red - verifica conexión o backend');
      }
      throw error;
    }
  }

  /**
   * Iniciar sesión con Google
   */
  async loginWithGoogle() {
    try {
      const provider = new GoogleAuthProvider();
      const userCredential = await signInWithPopup(auth, provider);
      const user = userCredential.user;
      
      // Obtener token
      const token = await user.getIdToken();
      localStorage.setItem('authToken', token);
      
      // Verificar si el usuario ya existe en el backend
      try {
        const profile = await this.getUserProfile(user.uid);
        return { user, profile };
      } catch (error) {
        // Si no existe, registrarlo
        const response = await api.post('/auth/register', {
          uid: user.uid,
          email: user.email,
          name: user.displayName,
        });
        return { user, profile: response.data };
      }
    } catch (error) {
      console.error('Error en login con Google:', error);
      throw error;
    }
  }

  /**
   * Crear usuario guest
   */
  async createGuest() {
    try {
      const response = await api.post('/auth/guest');
      const { user_id, expires_at } = response.data;
      
      // Guardar datos del guest
      localStorage.setItem('guestId', user_id);
      localStorage.setItem('guestExpires', expires_at);
      
      return response.data;
    } catch (error) {
      console.error('Error creando usuario guest:', error);
      throw error;
    }
  }

  /**
   * Cerrar sesión
   */
  async logout() {
    try {
      await signOut(auth);
      localStorage.removeItem('authToken');
      localStorage.removeItem('guestId');
      localStorage.removeItem('guestExpires');
    } catch (error) {
      console.error('Error en logout:', error);
      throw error;
    }
  }

  /**
   * Obtener perfil del usuario desde el backend
   */
  async getUserProfile(userId) {
    try {
      const response = await api.get(`/users/${userId}/profile`);
      // El backend devuelve { success: true, profile: {...} }
      return response.data.profile || response.data;
    } catch (error) {
      console.error('Error obteniendo perfil:', error);
      throw error;
    }
  }

  /**
   * Actualizar perfil del usuario
   */
  async updateUserProfile(userId, data) {
    try {
      const response = await api.put(`/users/${userId}/profile`, data);
      return response.data;
    } catch (error) {
      console.error('Error actualizando perfil:', error);
      throw error;
    }
  }

  /**
   * Observar cambios en el estado de autenticación (y token)
   * Actualiza automáticamente el token en localStorage cuando cambia.
   */
  onAuthChange(callback) {
    return onIdTokenChanged(auth, async (user) => {
      if (user) {
        // Obtener token fresco y guardarlo
        try {
          const token = await user.getIdToken();
          localStorage.setItem('authToken', token);
        } catch (error) {
          console.error('Error obteniendo token:', error);
        }
      } else {
        localStorage.removeItem('authToken');
      }
      callback(user);
    });
  }
}

export default new AuthService();
