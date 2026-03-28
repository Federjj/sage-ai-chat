import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  sessions: [],
  currentSession: null,
  messages: [],
  loading: false,
  sending: false,
  error: null,
  typingBubbles: [], // Para animación de burbujas
  socketConnected: true, // Suponemos conectado inicialmente
  socketError: null, // Error de conexión de socket
  pendingMessage: null, // Mensaje pendiente de reenvío { session_id, message, history, user_profile }
  hasMore: false, // Indica si hay más mensajes antiguos para cargar
  loadingMore: false, // Indica que se están cargando más mensajes (scroll infinito)
  oldestOrder: null, // order del mensaje más antiguo cargado (para paginación)
};

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    setSessions: (state, action) => {
      state.sessions = action.payload;
    },
    setCurrentSession: (state, action) => {
      state.currentSession = action.payload;
    },
    setTemporarySession: (state) => {
      state.currentSession = {
        session_id: null,
        title: "Nueva conversación",
        isTemporary: true,
      };
      state.messages = [];
    },
    setMessages: (state, action) => {
      state.messages = action.payload;
    },
    addMessage: (state, action) => {
      state.messages.push(action.payload);
    },
    addTypingBubble: (state, action) => {
      state.typingBubbles.push(action.payload);
    },
    clearTypingBubbles: (state) => {
      state.typingBubbles = [];
    },
    setLoading: (state, action) => {
      state.loading = action.payload;
    },
    setSending: (state, action) => {
      state.sending = action.payload;
    },
    setError: (state, action) => {
      state.error = action.payload;
    },
    createNewSession: (state, action) => {
      state.sessions.unshift(action.payload);
      state.currentSession = action.payload;
      state.messages = [];
    },
    deleteSession: (state, action) => {
      state.sessions = state.sessions.filter(s => s.session_id !== action.payload);
      if (state.currentSession?.session_id === action.payload) {
        state.currentSession = null;
        state.messages = [];
      }
    },
    addSession: (state, action) => {
      // Agrega una sesión a la lista sin modificar mensajes
      state.sessions.unshift(action.payload);
    },
    updateSessionTitle: (state, action) => {
      const { session_id, title } = action.payload;
      // Actualizar en la lista de sesiones
      const sessionIndex = state.sessions.findIndex(s => s.session_id === session_id);
      if (sessionIndex !== -1) {
        state.sessions[sessionIndex].title = title;
      }
      // Si la sesión actual es la misma, actualizar también
      if (state.currentSession?.session_id === session_id) {
        state.currentSession.title = title;
      }
    },
    updateSession: (state, action) => {
      const { session_id, ...updates } = action.payload;
      // Actualizar en la lista de sesiones
      const sessionIndex = state.sessions.findIndex(s => s.session_id === session_id);
      if (sessionIndex !== -1) {
        state.sessions[sessionIndex] = { ...state.sessions[sessionIndex], ...updates };
      }
      // Si la sesión actual es la misma, actualizar también
      if (state.currentSession?.session_id === session_id) {
        state.currentSession = { ...state.currentSession, ...updates };
      }
    },
    setSocketConnected: (state, action) => {
      state.socketConnected = action.payload;
    },
    setSocketError: (state, action) => {
      state.socketError = action.payload;
    },
    setPendingMessage: (state, action) => {
      state.pendingMessage = action.payload;
    },
    clearPendingMessage: (state) => {
      state.pendingMessage = null;
    },
    setHasMore: (state, action) => {
      state.hasMore = action.payload;
    },
    setLoadingMore: (state, action) => {
      state.loadingMore = action.payload;
    },
    setOldestOrder: (state, action) => {
      state.oldestOrder = action.payload;
    },
    prependMessages: (state, action) => {
      // Añade mensajes al principio del array manteniendo el orden
      state.messages = [...action.payload, ...state.messages];
    },
  },
});

export const {
  setSessions,
  setCurrentSession,
  setTemporarySession,
  setMessages,
  addMessage,
  addTypingBubble,
  clearTypingBubbles,
  setLoading,
  setSending,
  setError,
  createNewSession,
  addSession,
  deleteSession,
  updateSessionTitle,
  updateSession,
  setSocketConnected,
  setSocketError,
  setPendingMessage,
  clearPendingMessage,
  setHasMore,
  setLoadingMore,
  setOldestOrder,
  prependMessages,
} = chatSlice.actions;

export default chatSlice.reducer;
