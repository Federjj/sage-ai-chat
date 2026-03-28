import { storage } from '../config/firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import authService from './authService';
import api from '../config/api';

/**
 * Servicio para manejar la imagen de perfil del usuario
 */
class ProfileImageService {
  /**
   * Sube una imagen de perfil a Firebase Storage y actualiza el perfil del usuario.
   * @param {string} userId - ID del usuario
   * @param {File} file - Archivo de imagen
   * @returns {Promise<string>} URL de descarga de la imagen
   */
  async uploadProfileImage(userId, file) {
    try {
      // Validar tipo y tamaño (opcional)
      if (!file.type.startsWith('image/')) {
        throw new Error('El archivo debe ser una imagen');
      }
      if (file.size > 5 * 1024 * 1024) { // 5 MB
        throw new Error('La imagen no puede superar los 5 MB');
      }

      // Crear FormData para enviar el archivo
      const formData = new FormData();
      formData.append('file', file);

      // Llamar al endpoint del backend
      const response = await api.post(`/users/${userId}/profile/image`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      const downloadURL = response.data.profile_image_url;
      
      // Actualizar perfil del usuario con la nueva URL (ya lo hace el backend, pero por si acaso)
      await this.updateProfileImageUrl(userId, downloadURL);
      
      return downloadURL;
    } catch (error) {
      console.error('Error subiendo imagen de perfil:', error);
      throw error;
    }
  }

  /**
   * Actualiza la URL de la imagen de perfil en el perfil del usuario (Firestore)
   * @param {string} userId - ID del usuario
   * @param {string} imageUrl - URL de la imagen
   */
  async updateProfileImageUrl(userId, imageUrl) {
    try {
      // Actualizar perfil usando el endpoint existente
      await api.put(`/users/${userId}/profile`, {
        profile_image_url: imageUrl,
      });
    } catch (error) {
      console.error('Error actualizando URL de imagen en perfil:', error);
      throw error;
    }
  }

  /**
   * Obtiene la URL de la imagen de perfil del usuario desde Firestore.
   * @param {string} userId - ID del usuario
   * @returns {Promise<string|null>} URL de la imagen o null si no existe
   */
  async getProfileImageUrl(userId) {
    try {
      const response = await api.get(`/users/${userId}/profile`);
      return response.data.profile?.profile_image_url || null;
    } catch (error) {
      console.error('Error obteniendo URL de imagen de perfil:', error);
      return null;
    }
  }

  /**
   * Elimina la imagen de perfil de Storage (opcional)
   * @param {string} userId - ID del usuario
   */
  async deleteProfileImage(userId) {
    try {
      const storageRef = ref(storage, `profile_images/${userId}`);
      // Necesitaríamos importar deleteObject, pero por simplicidad omitimos.
      // await deleteObject(storageRef);
      console.warn('Eliminación de imagen no implementada aún');
    } catch (error) {
      console.error('Error eliminando imagen de perfil:', error);
    }
  }
}

export default new ProfileImageService();