import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  user: null,
  userProfile: null,
  loading: false,
  error: null,
  isAuthenticated: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setUser: (state, action) => {
      state.user = action.payload;
      state.isAuthenticated = !!action.payload;
      state.loading = false;
    },
    setUserProfile: (state, action) => {
      state.userProfile = action.payload;
      // Si hay perfil, marcar como autenticado (para usuarios invitados)
      if (action.payload) {
        state.isAuthenticated = true;
      }
    },
    setLoading: (state, action) => {
      state.loading = action.payload;
    },
    setError: (state, action) => {
      state.error = action.payload;
      state.loading = false;
    },
    logout: (state) => {
      state.user = null;
      state.userProfile = null;
      state.isAuthenticated = false;
      state.error = null;
    },
  },
});

export const { setUser, setUserProfile, setLoading, setError, logout } = authSlice.actions;
export default authSlice.reducer;
