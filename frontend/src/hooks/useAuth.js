import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { setUser, setUserProfile, setLoading, logout } from '../features/auth/authSlice';
import authService from '../services/authService';

/**
 * Hook personalizado para manejar autenticación
 */
export const useAuth = () => {
  const dispatch = useDispatch();
  const { user, userProfile, loading, error, isAuthenticated } = useSelector((state) => state.auth);
  const authChecked = useRef(false);
  const isMountedRef = useRef(true);
  const subscriptionActiveRef = useRef(false);

  useEffect(() => {
    console.log('useAuth: useEffect ejecutado, user:', user ? user.uid : 'null', 'authChecked:', authChecked.current);
    isMountedRef.current = true;
    
    // Si ya hay una suscripción activa, salir para evitar duplicados
    if (subscriptionActiveRef.current) {
      console.log('useAuth: Suscripción ya activa, saliendo del efecto');
      return;
    }
    subscriptionActiveRef.current = true;
    console.log('useAuth: Suscripción activada');
    
    // Solo activar loading si no hay usuario autenticado y aún no hemos verificado autenticación
    if (!user && !authChecked.current) {
      dispatch(setLoading(true));
      console.log('useAuth: loading establecido en true');
    }
    
    let isInitialLoad = true;
    
    // Verificar si hay usuario invitado en localStorage
    const guestId = localStorage.getItem('guestId');
    const guestExpires = localStorage.getItem('guestExpires');
    const isGuestValid = guestId && guestExpires && new Date(guestExpires) > new Date();
    
    if (isGuestValid) {
      // Restaurar sesión de invitado
      const guestUser = {
        uid: guestId,
        email: null,
        isGuest: true
      };
      const guestProfile = {
        user_id: guestId,
        name: 'Invitado',
        is_guest: true
      };
      dispatch(setUser(guestUser));
      dispatch(setUserProfile(guestProfile));
      dispatch(setLoading(false));
      authChecked.current = true;
      return; // No necesitamos observar Firebase Auth para invitados
    }
    
    // Observar cambios en el estado de autenticación de Firebase
    console.log('useAuth: Observando cambios de autenticación de Firebase');
    const unsubscribe = authService.onAuthChange(async (firebaseUser) => {
      console.log('useAuth: onAuthChange llamado con firebaseUser:', firebaseUser ? firebaseUser.uid : 'null');
      if (!isMountedRef.current) {
        console.log('useAuth: Componente desmontado, ignorando callback');
        return;
      }
      if (firebaseUser) {
        try {
          // Solo cargar perfil en la carga inicial o si no existe
          if (isInitialLoad) {
            console.log('useAuth: Carga inicial, obteniendo perfil...');
            const profile = await authService.getUserProfile(firebaseUser.uid);
            dispatch(setUser(firebaseUser));
            dispatch(setUserProfile(profile));
            isInitialLoad = false;
            console.log('useAuth: Perfil obtenido, usuario autenticado');
          } else {
            // En cambios posteriores, solo actualizar el usuario
            dispatch(setUser(firebaseUser));
          }
        } catch (error) {
          console.error('Error obteniendo perfil:', error);
          dispatch(setUser(firebaseUser));
        }
      } else {
        console.log('useAuth: No hay usuario de Firebase, despachando logout');
        dispatch(logout());
      }
      dispatch(setLoading(false));
      authChecked.current = true;
      console.log('useAuth: loading establecido en false, authChecked true');
    });

    return () => {
      console.log('useAuth: Cleanup del efecto, desuscribiendo');
      unsubscribe();
      subscriptionActiveRef.current = false;
      isMountedRef.current = false;
    };
  }, [dispatch]);

  const login = async (email, password) => {
    dispatch(setLoading(true));
    try {
      const { user: firebaseUser, profile } = await authService.login(email, password);
      dispatch(setUser(firebaseUser));
      dispatch(setUserProfile(profile));
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  const register = async (email, password, userData) => {
    dispatch(setLoading(true));
    try {
      const { user: firebaseUser, profile } = await authService.register(email, password, userData);
      dispatch(setUser(firebaseUser));
      dispatch(setUserProfile(profile));
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  const loginWithGoogle = async () => {
    dispatch(setLoading(true));
    try {
      const { user: firebaseUser, profile } = await authService.loginWithGoogle();
      dispatch(setUser(firebaseUser));
      dispatch(setUserProfile(profile));
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  const createGuest = async () => {
    dispatch(setLoading(true));
    try {
      const guestData = await authService.createGuest();
      // Crear un objeto de usuario simulado para el guest
      const guestUser = {
        uid: guestData.user_id,
        email: null,
        isGuest: true
      };
      dispatch(setUser(guestUser));
      dispatch(setUserProfile(guestData));
      dispatch(setLoading(false));
      return { success: true, data: guestData };
    } catch (error) {
      dispatch(setLoading(false));
      return { success: false, error: error.message };
    }
  };

  const signOut = async () => {
    try {
      await authService.logout();
      dispatch(logout());
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  return {
    user,
    userProfile,
    loading,
    error,
    isAuthenticated,
    login,
    register,
    loginWithGoogle,
    createGuest,
    signOut,
  };
};
