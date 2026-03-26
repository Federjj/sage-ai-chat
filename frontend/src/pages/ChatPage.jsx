import { useEffect, useRef, useMemo } from "react";
import { useAuth } from "../hooks/useAuth";
import { useChat } from "../hooks/useChat";
import Sidebar from "../components/Sidebar";
import ChatBubble from "../components/ChatBubble";
import ChatInput from "../components/ChatInput";
import TypingIndicator from "../components/TypingIndicator";

const ChatPage = () => {
  const { user, userProfile, loading: authLoading } = useAuth();

  // Usar useMemo para evitar que userId cambie en cada render
  const userId = useMemo(() => {
    return user?.uid || userProfile?.user_id;
  }, [user?.uid, userProfile?.user_id]);

  const {
    sessions,
    currentSession,
    messages,
    sending,
    loading: loadingMessages,
    typingBubbles,
    socketConnected,
    socketError,
    pendingMessage,
    hasMore,
    loadingMore,
    loadMoreMessages,
    createSession,
    startNewSession,
    deleteSession,
    selectSession,
    sendMessage,
    retryPendingMessage,
  } = useChat(userId);

  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);

  // Debug: Log para ver qué está pasando
  useEffect(() => {
    console.log("ChatPage - Debug:", {
      user: user?.uid,
      userProfile: userProfile?.user_id,
      userId,
      loading: loadingMessages,
      sessions: sessions?.length,
      currentSession: currentSession?.id,
      messages: messages?.length,
    });
  }, [
    user,
    userProfile,
    userId,
    loadingMessages,
    sessions,
    currentSession,
    messages,
  ]);

  // Auto-scroll al final cuando hay nuevos mensajes
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typingBubbles]);

  // Cargar más mensajes al hacer scroll hacia arriba
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;

    const handleScroll = () => {
      // Si el scroll está cerca de la parte superior (menos de 100px) y hay más mensajes y no se está cargando
      if (container.scrollTop < 100 && hasMore && !loadingMore) {
        loadMoreMessages();
      }
    };

    container.addEventListener("scroll", handleScroll);
    return () => container.removeEventListener("scroll", handleScroll);
  }, [hasMore, loadingMore, loadMoreMessages]);

  // Mostrar loading mientras se carga el usuario
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-sage-400 mx-auto mb-4"></div>
          <p className="text-gray-600">Cargando perfil...</p>
        </div>
      </div>
    );
  }

  // Mostrar error si no hay userId
  if (!userId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <h3 className="text-2xl font-bold text-red-600 mb-2">Error</h3>
          <p className="text-gray-600 mb-4">
            No se pudo obtener el ID del usuario
          </p>
          <button
            onClick={() => (window.location.href = "/login")}
            className="btn-primary"
          >
            Volver al login
          </button>
        </div>
      </div>
    );
  }

  const handleSendMessage = async (messageText) => {
    await sendMessage(messageText, userProfile);
  };

  const handleNewSession = () => {
    startNewSession();
  };

  const handleDeleteSession = async (sessionId) => {
    if (window.confirm("¿Estás seguro de eliminar esta conversación?")) {
      await deleteSession(sessionId);
    }
  };

  const lastUserMessageIndex = messages
    ? messages.reduce((acc, msg, idx) => (msg.role === "user" ? idx : acc), -1)
    : -1;
  const showError =
    socketError && pendingMessage && lastUserMessageIndex !== -1;

  console.log(
    "Rendering ChatPage - sessions:",
    sessions,
    "currentSession:",
    currentSession,
    "messages:",
    messages,
  );

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <Sidebar
        sessions={sessions || []}
        currentSession={currentSession}
        onSelectSession={selectSession}
        onNewSession={handleNewSession}
        onDeleteSession={handleDeleteSession}
      />

      {/* Chat area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="bg-white border-b border-gray-200 p-4">
          <h2 className="text-lg font-semibold text-gray-800">
            {currentSession?.title || "SAGE AI"}
          </h2>
          <p className="text-sm text-gray-500">
            Tu compañero universitario siempre disponible
          </p>
        </div>

        {/* Messages */}
        <div
          ref={messagesContainerRef}
          className="flex-1 overflow-y-auto p-4 space-y-2"
        >
          {loadingMessages && currentSession ? (
            <div className="flex items-center justify-center h-full">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-sage-400"></div>
            </div>
          ) : !currentSession && (!messages || messages.length === 0) ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <div className="text-6xl mb-4">🌿</div>
                <h3 className="text-2xl font-bold text-sage-400 mb-2">
                  ¡Hola! Soy SAGE
                </h3>
                <p className="text-gray-600 mb-6">
                  Tu compañero universitario para acompañarte emocionalmente
                </p>
                <button onClick={handleNewSession} className="btn-primary">
                  Iniciar conversación
                </button>
              </div>
            </div>
          ) : (
            <>
              {loadingMore && (
                <div className="flex justify-center py-2">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-sage-400"></div>
                </div>
              )}
              {messages &&
                messages.map((message, index) => (
                  <div key={index} className="relative">
                    <ChatBubble
                      message={message}
                      isUser={message.role === "user"}
                    />
                    {showError &&
                      index === lastUserMessageIndex &&
                      message.role === "user" && (
                        <div className="flex items-center justify-end mt-1 space-x-1">
                          <span className="text-xs text-red-500">
                            Error al enviar el mensaje
                          </span>
                          <button
                            onClick={retryPendingMessage}
                            className="text-red-500 hover:text-red-700"
                            aria-label="Reintentar"
                          >
                            <svg
                              className="w-4 h-4"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                              xmlns="http://www.w3.org/2000/svg"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                              />
                            </svg>
                          </button>
                        </div>
                      )}
                  </div>
                ))}

              {/* Burbujas de escritura */}
              {typingBubbles &&
                typingBubbles.map((bubble, index) => (
                  <ChatBubble
                    key={`typing-${index}`}
                    message={bubble}
                    isUser={false}
                    delay={index * 800}
                  />
                ))}

              {/* Indicador de escritura */}
              {sending && (!typingBubbles || typingBubbles.length === 0) && (
                <TypingIndicator />
              )}

              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* Input */}
        {currentSession && (
          <ChatInput onSend={handleSendMessage} disabled={sending} />
        )}
      </div>
    </div>
  );
};

export default ChatPage;
