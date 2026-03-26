/**
 * Utilidades de autenticación para tokens.
 */

/**
 * Obtiene el token de autenticación desde localStorage.
 * @returns {string|null} Token JWT o null si no existe.
 */
export const getAuthToken = () => {
  return localStorage.getItem('authToken');
};

/**
 * Obtiene el ID de usuario desde localStorage.
 * @returns {string|null} User ID o null si no existe.
 */
export const getUserId = () => {
  return localStorage.getItem('userId');
};

/**
 * Obtiene el perfil de usuario desde localStorage.
 * @returns {object|null} Perfil parseado o null.
 */
export const getUserProfile = () => {
  const profile = localStorage.getItem('userProfile');
  try {
    return profile ? JSON.parse(profile) : null;
  } catch {
    return null;
  }
};