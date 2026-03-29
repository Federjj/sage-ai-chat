import { useEffect, useRef, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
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
  deleteSession as deleteSessionAction,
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
} from '../features/chat/chatSlice';
import chatService from '../services/chatService';
import socketService from '../services/socketService';

/**
 * Hook personalizado para manejar el chat
 */
export const useChat = (userId) => {
  const dispatch = useDispatch();
  const {
    sessions,
    currentSession,
    messages,
    loading,
    sending,
    error,
    typingBubbles,
    socketConnected,
    socketError,
    pendingMessage,
    hasMore,
    loadingMore,
    oldestOrder,
  } = useSelector((state) => state.chat);

  const listenersRegisteredRef = useRef(false);
  const currentSessionRef = useRef(currentSession);
  const processedBubblesRef = useRef(new Set());
  const lastSentMessageRef = useRef(null);
  const isRetryingPendingMessageRef = useRef(false);
  const lastAssistantBubbleContentRef = useRef('');
  const sessionsLoadedRef = useRef(false);
  const lastUserIdRef = useRef(null);

  // Cargar sesiones del usuario al montar
  useEffect(() => {
    if (!userId) return;
    // Si ya cargamos sesiones para este userId, no repetir
    if (sessionsLoadedRef.current && lastUserIdRef.current === userId) {
      console.log('Sesiones ya cargadas para este usuario, omitiendo');
      return;
    }
    // Resetear si el userId cambió
    if (lastUserIdRef.current !== userId) {
      sessionsLoadedRef.current = false;
    }
    if (!sessionsLoadedRef.current) {
      loadSessions();
      sessionsLoadedRef.current = true;
      lastUserIdRef.current = userId;
    }
  }, [userId]);

  // Actualizar ref de sesión actual
  useEffect(() => {
    currentSessionRef.current = currentSession;
  }, [currentSession]);

  // Limpiar burbujas procesadas cuando cambia la sesión
  useEffect(() => {
    processedBubblesRef.current.clear();
    isRetryingPendingMessageRef.current = false;
    lastAssistantBubbleContentRef.current = '';
  }, [currentSession?.session_id]);

  // Callbacks estables para eventos de socket
  const handleAssistantBubble = useCallback((data) => {
    console.log('handleAssistantBubble:', data);
    // Verificar que la sesión coincida con la actual (usando ref)
    if (currentSessionRef.current && data.session_id === currentSessionRef.current.session_id) {
      // Crear clave única para esta burbuja (session_id + índice)
      const bubbleKey = `${data.session_id}-${data.index ?? 0}`;
      // Si ya procesamos esta burbuja, ignorar (puede ser duplicado por múltiples conexiones)
      if (processedBubblesRef.current.has(bubbleKey)) {
        console.log('Burbuja duplicada ignorada:', bubbleKey);
        return;
      }
      processedBubblesRef.current.add(bubbleKey);
      const bubble = {
        role: 'assistant',
        content: data.bubble,
        timestamp: new Date().toISOString(),
      };
      dispatch(addMessage(bubble));
      // Guardar el contenido de la burbuja para actualizar la sesión al completar
      lastAssistantBubbleContentRef.current = data.bubble;
    }
  }, [dispatch]);

  const handleAssistantComplete = useCallback((data) => {
    console.log('handleAssistantComplete:', data);
    dispatch(clearTypingBubbles());
    dispatch(setSending(false));
    // Limpiar mensaje pendiente ya que la respuesta se completó
    dispatch(clearPendingMessage());
    lastSentMessageRef.current = null;
    isRetryingPendingMessageRef.current = false;
    // Si se generó un título, actualizar la sesión en el estado
    if (data.generated_title) {
      dispatch(updateSessionTitle({
        session_id: data.session_id,
        title: data.generated_title,
      }));
    }
    // Actualizar la sesión con el último mensaje del asistente
    if (lastAssistantBubbleContentRef.current) {
      dispatch(updateSession({
        session_id: data.session_id,
        lastMessage: lastAssistantBubbleContentRef.current,
        updatedAt: new Date().toISOString(),
      }));
    }
  }, [dispatch]);

  const handleError = useCallback((data) => {
    console.error('Error desde socket:', data);
    dispatch(setError(data.error));
    dispatch(setSending(false));
    dispatch(clearTypingBubbles());
    // Limpiar mensaje pendiente ya que ocurrió un error
    dispatch(clearPendingMessage());
    lastSentMessageRef.current = null;
    isRetryingPendingMessageRef.current = false;
  }, [dispatch]);

  const handleConnect = useCallback((data) => {
    console.log('Socket conectado:', data);
    dispatch(setSocketConnected(true));
    dispatch(setSocketError(null));
    // Si hay un mensaje pendiente, reintentar enviarlo
    if (pendingMessage && !isRetryingPendingMessageRef.current) {
      // Verificar que el mensaje pendiente pertenezca a la sesión actual
      if (currentSessionRef.current && pendingMessage.session_id === currentSessionRef.current.session_id) {
        console.log('Mensaje pendiente detectado, reintentando...', pendingMessage);
        isRetryingPendingMessageRef.current = true;
        // Restaurar el mensaje en lastSentMessageRef para seguimiento
        lastSentMessageRef.current = pendingMessage;
        // Establecer estado de envío
        dispatch(setSending(true));
        // Enviar el mensaje pendiente a través del socket
        socketService.emit('chat_message', pendingMessage);
        // Limpiar pendingMessage del estado (ya se está reintentando)
        dispatch(clearPendingMessage());
      } else {
        // El mensaje pendiente pertenece a otra sesión, limpiarlo
        console.log('Mensaje pendiente ignorado (sesión diferente)', pendingMessage);
        dispatch(clearPendingMessage());
        isRetryingPendingMessageRef.current = false;
      }
    }
  }, [dispatch, pendingMessage]);

  const handleDisconnect = useCallback((data) => {
    console.log('Socket desconectado:', data.reason);
    dispatch(setSocketConnected(false));
    dispatch(setSocketError(`Desconectado: ${data.reason}`));
    // Si hay un mensaje en proceso de envío, guardarlo como pendiente
    if (sending && lastSentMessageRef.current) {
      console.log('Mensaje en envío perdido, guardando como pendiente:', lastSentMessageRef.current);
      dispatch(setPendingMessage(lastSentMessageRef.current));
    }
  }, [dispatch, sending]);

  const handleConnectError = useCallback((error) => {
    console.error('Error de conexión socket:', error);
    dispatch(setSocketConnected(false));
    dispatch(setSocketError(`Error de conexión: ${error.message}`));
  }, [dispatch]);

  // Conectar Socket.IO y manejar eventos en tiempo real
  useEffect(() => {
    if (!userId) return;
    if (listenersRegisteredRef.current) {
      console.log('Listeners ya registrados, omitiendo');
      return;
    }

    // Conectar socket
    socketService.connect();

    // Registrar listeners (usando callbacks estables)
    socketService.on('assistant_bubble', handleAssistantBubble);
    socketService.on('assistant_complete', handleAssistantComplete);
    socketService.on('error', handleError);
    socketService.on('connect', handleConnect);
    socketService.on('disconnect', handleDisconnect);
    socketService.on('connect_error', handleConnectError);

    listenersRegisteredRef.current = true;

    // Limpieza al desmontar
    return () => {
      socketService.off('assistant_bubble', handleAssistantBubble);
      socketService.off('assistant_complete', handleAssistantComplete);
      socketService.off('error', handleError);
      socketService.off('connect', handleConnect);
      socketService.off('disconnect', handleDisconnect);
      socketService.off('connect_error', handleConnectError);
      listenersRegisteredRef.current = false;
      // No desconectamos el socket para mantenerlo vivo entre componentes
    };
  }, [userId, dispatch, handleAssistantBubble, handleAssistantComplete, handleError, handleConnect, handleDisconnect, handleConnectError]);

  const justCreatedSessionRef = useRef(false);

  // Cargar mensajes cuando cambia la sesión actual
  useEffect(() => {
    console.log('useEffect currentSession?.session_id:', currentSession?.session_id);
    if (currentSession?.session_id) {
      if (justCreatedSessionRef.current) {
        console.log('Sesión recién creada temporalmente, omitiendo loadMessages para no borrar el primer mensaje optimista.');
        justCreatedSessionRef.current = false;
      } else {
        console.log('Cargando mensajes para sesión:', currentSession.session_id);
        loadMessages(currentSession.session_id);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSession?.session_id]);

  const loadSessions = async () => {
    dispatch(setLoading(true));
    try {
      const sessionsData = await chatService.getUserSessions(userId);
      dispatch(setSessions(sessionsData));
    } catch (error) {
      dispatch(setError(error.message));
    } finally {
      dispatch(setLoading(false));
    }
  };

  // Dividir mensajes assistant en burbujas
  const splitAssistantMessage = (content) => {
    if (!content || typeof content !== 'string') return [content];
    // Dividir por puntuación . ! ? manteniendo los signos
    const sentences = content.split(/([.!?])\s+/);
    const bubbles = [];
    let i = 0;
    while (i < sentences.length) {
      if (i + 1 < sentences.length && sentences[i + 1].match(/^[.!?]$/)) {
        bubbles.push((sentences[i] + sentences[i + 1]).trim());
        i += 2;
      } else {
        if (sentences[i].trim()) {
          bubbles.push(sentences[i].trim());
        }
        i += 1;
      }
    }
    // Filtrar vacíos
    const filtered = bubbles.filter(b => b && !b.match(/^[.!?]$/));
    if (filtered.length === 0) return [content];
    return filtered;
  };

  const loadMessages = async (sessionId) => {
    console.log('loadMessages llamado con sessionId:', sessionId);
    // Resetear estados de paginación al cargar una nueva sesión
    dispatch(setHasMore(false));
    dispatch(setLoadingMore(false));
    dispatch(setOldestOrder(null));
    dispatch(setLoading(true));
    dispatch(setMessages([]));
    try {
      const response = await chatService.getSessionMessages(sessionId, 30);
      console.log('loadMessages - respuesta cruda:', response);
      // El backend devuelve { success: true, messages: [...], count: ... }
      const messages = response.messages || response;
      // Asegurar que sea un array
      const messagesArray = Array.isArray(messages) ? messages : [];
      console.log('loadMessages - messagesArray:', messagesArray);
      
      // Ordenar mensajes por timestamp (created_at) y role
      const sortedMessages = messagesArray.sort((a, b) => {
        // Prioridad por order si existe
        if (a.order !== undefined && b.order !== undefined) {
          return a.order - b.order;
        }
        // Luego por created_at (timestamp)
        const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
        if (timeA !== timeB) {
          return timeA - timeB;
        }
        // Finalmente por role (user antes que assistant)
        const roleOrder = { user: 0, assistant: 1 };
        return (roleOrder[a.role] || 2) - (roleOrder[b.role] || 2);
      });
      
      // Expandir mensajes assistant en burbujas
      const expandedMessages = [];
      sortedMessages.forEach(msg => {
        if (msg.role === 'assistant') {
          const fragments = splitAssistantMessage(msg.content);
          fragments.forEach((fragment, index) => {
            expandedMessages.push({
              ...msg,
              content: fragment,
              // Mantener mismo created_at, pero agregar un offset pequeño para orden visual
              created_at: msg.created_at,
              fragmentIndex: index,
            });
          });
        } else {
          expandedMessages.push(msg);
        }
      });
      
      console.log('loadMessages - mensajes expandidos:', expandedMessages);
      dispatch(setMessages(expandedMessages));
      
      // Calcular si hay más mensajes para cargar
      if (messagesArray.length > 0) {
        const oldest = messagesArray.reduce((min, msg) =>
          msg.order !== undefined && msg.order < min ? msg.order : min,
          messagesArray[0].order
        );
        dispatch(setOldestOrder(oldest));
        // Si la cantidad de mensajes devueltos es igual al límite (30), asumimos que puede haber más
        const hasMore = messagesArray.length === 30;
        dispatch(setHasMore(hasMore));
      } else {
        dispatch(setHasMore(false));
      }
    } catch (error) {
      console.error('loadMessages - error:', error);
      dispatch(setError(error.message));
    } finally {
      dispatch(setLoading(false));
    }
  };

  const loadMoreMessages = async () => {
    if (!hasMore || loadingMore || !currentSession?.session_id) {
      console.log('loadMoreMessages ignorado:', { hasMore, loadingMore, sessionId: currentSession?.session_id });
      return;
    }
    dispatch(setLoadingMore(true));
    const sessionId = currentSession.session_id;
    const before = oldestOrder; // El order más antiguo que tenemos
    try {
      console.log('loadMoreMessages solicitando mensajes más antiguos antes de order:', before);
      const response = await chatService.getSessionMessages(sessionId, 30, before);
      const messages = response.messages || response;
      const messagesArray = Array.isArray(messages) ? messages : [];
      console.log('loadMoreMessages - mensajes recibidos:', messagesArray.length);

      if (messagesArray.length === 0) {
        // No hay más mensajes
        dispatch(setHasMore(false));
        dispatch(setLoadingMore(false));
        return;
      }

      // Ordenar mensajes por order ascendente (más antiguos primero) para mantener coherencia
      const sortedMessages = messagesArray.sort((a, b) => {
        if (a.order !== undefined && b.order !== undefined) {
          return a.order - b.order;
        }
        const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
        if (timeA !== timeB) {
          return timeA - timeB;
        }
        const roleOrder = { user: 0, assistant: 1 };
        return (roleOrder[a.role] || 2) - (roleOrder[b.role] || 2);
      });

      // Expandir mensajes assistant en burbujas (igual que loadMessages)
      const expandedMessages = [];
      sortedMessages.forEach(msg => {
        if (msg.role === 'assistant') {
          const fragments = splitAssistantMessage(msg.content);
          fragments.forEach((fragment, index) => {
            expandedMessages.push({
              ...msg,
              content: fragment,
              created_at: msg.created_at,
              fragmentIndex: index,
            });
          });
        } else {
          expandedMessages.push(msg);
        }
      });

      // Prepend a los mensajes existentes (son más antiguos)
      dispatch(prependMessages(expandedMessages));

      // Actualizar oldestOrder con el order más antiguo de los nuevos mensajes cargados
      const newOldest = sortedMessages.reduce((min, msg) =>
        msg.order !== undefined && msg.order < min ? msg.order : min,
        sortedMessages[0].order
      );
      dispatch(setOldestOrder(newOldest));

      // Si la cantidad de mensajes devueltos es menor que el límite, no hay más
      const stillHasMore = messagesArray.length === 30;
      dispatch(setHasMore(stillHasMore));
    } catch (error) {
      console.error('loadMoreMessages - error:', error);
      dispatch(setError(error.message));
    } finally {
      dispatch(setLoadingMore(false));
    }
  };

  const startNewSession = () => {
    dispatch(setTemporarySession());
  };

  const createSession = async (title = 'Nueva conversación') => {
    try {
      const newSession = await chatService.createSession(userId, title);
      justCreatedSessionRef.current = true;
      dispatch(createNewSession(newSession));
      return { success: true, session: newSession };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  const deleteSession = async (sessionId) => {
    try {
      await chatService.deleteSession(sessionId);
      dispatch(deleteSessionAction(sessionId));
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  const renameSession = async (sessionId, title) => {
    try {
      await chatService.updateSessionTitle(sessionId, title);
      dispatch(updateSessionTitle({ session_id: sessionId, title }));
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  const selectSession = (session) => {
    dispatch(setCurrentSession(session));
  };

const sendMessage = async (messageText, userProfile = null) => {
    let sessionId = null;
    // Si no hay sesión actual o es temporal, crear una nueva sesión real
    if (!currentSession || currentSession.session_id === null) {
      const result = await createSession();
      if (!result.success) return result;
      // Usar el session_id de la sesión recién creada
      sessionId = result.session.session_id;
    } else {
      sessionId = currentSession.session_id;
    }

    //Limpiar burbujas procesadas antes de cada mensaje nuevo
    processedBubblesRef.current.clear();

    dispatch(setSending(true));
    
    const userMessage = {
      role: 'user',
      content: messageText,
      timestamp: new Date().toISOString(),
    };
    dispatch(addMessage(userMessage));
    // Actualizar la sesión con el último mensaje del usuario
    dispatch(updateSession({
      session_id: sessionId,
      lastMessage: messageText,
      updatedAt: userMessage.timestamp,
    }));

    try {
      // Preparar historial (últimos 10 mensajes)
      const history = messages.slice(-10).map(msg => ({
        role: msg.role,
        content: msg.content,
      }));

      // Guardar mensaje para posible reintento
      lastSentMessageRef.current = {
        session_id: sessionId,
        message: messageText,
        history,
        user_profile: userProfile,
        user_id: userId,
      };

      // Enviar mensaje a través de Socket.IO
      socketService.emit('chat_message', lastSentMessageRef.current);

      // No esperamos respuesta sincrónica; los eventos assistant_bubble y assistant_complete
      // se manejan en el listener del socket.
      // El estado sending se mantendrá hasta que recibamos assistant_complete.
      // Devolvemos éxito inmediatamente (la UI ya muestra el mensaje del usuario).
      // El estado sending se limpiará cuando llegue assistant_complete (o error) mediante el listener.
      return { success: true, response: { message: 'Mensaje enviado, esperando respuesta...' } };
    } catch (error) {
      dispatch(setError(error.message));
      return { success: false, error: error.message };
    } finally {
      // Nota: No desactivamos sending aquí, porque lo hará el listener de assistant_complete o error.
      // Sin embargo, si hay un error inmediato (socket no conectado), debemos desactivar sending.
      // Por ahora, dejamos que el listener lo maneje.
    }
  };

  const retryPendingMessage = () => {
    if (pendingMessage) {
      console.log('Reintentando mensaje pendiente manualmente:', pendingMessage);
      lastSentMessageRef.current = pendingMessage;
      dispatch(setSending(true));
      socketService.emit('chat_message', pendingMessage);
      // No limpiamos pendingMessage, se limpiará cuando se complete o falle
    }
  };

  return {
    sessions,
    currentSession,
    messages,
    loading,
    sending,
    error,
    typingBubbles,
    socketConnected,
    socketError,
    pendingMessage,
    hasMore,
    loadingMore,
    oldestOrder,
    loadSessions,
    loadMessages,
    loadMoreMessages,
    startNewSession,
    createSession,
    deleteSession,
    renameSession,
    selectSession,
    sendMessage,
    retryPendingMessage,
  };
};
