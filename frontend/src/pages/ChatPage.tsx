import { useEffect, useRef, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Leaf, ChevronLeft, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import ChatSidebar from "../components/ChatSidebar";
import MobileSessionList from "../components/MobileSessionList";
import ChatBubble from "../components/ChatBubble";
import type { ChatMessage } from "../components/ChatBubble";
import ChatInput from "../components/ChatInput";
import TypingIndicator from "../components/TypingIndicator";
import DateSeparator from "../components/DateSeparator";
import { useIsMobile, useIsCompact } from "../hooks/useIsMobile";
import ProfileModal from "../components/ProfileModal";
import { soundSystem } from "../lib/sounds";
import { useAuth } from "../hooks/useAuth";
import { useChat } from "../hooks/useChat";

const ChatPage = () => {
  const { user, userProfile, loading: authLoading } = useAuth();
  const userId = user?.uid || userProfile?.user_id;

  const {
    sessions,
    currentSession,
    messages,
    sending,
    loading: loadingMessages,
    typingBubbles,
    socketError,
    pendingMessage,
    hasMore,
    loadingMore,
    loadMoreMessages,
    startNewSession,
    deleteSession,
    selectSession,
    sendMessage,
    retryPendingMessage,
  } = useChat(userId);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const [newMessageIds, setNewMessageIds] = useState<Set<number>>(new Set());
  
  const rawIsTyping = sending || (typingBubbles && typingBubbles.length > 0);
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (rawIsTyping) {
      timer = setTimeout(() => {
        setIsTyping(true);
        soundSystem.playTyping();
      }, 2000);
    } else {
      setIsTyping(false);
    }
    return () => clearTimeout(timer);
  }, [rawIsTyping]);

  const prevMessagesRef = useRef<ChatMessage[] | null>(null);

  useEffect(() => {
    if (prevMessagesRef.current && messages && messages.length > prevMessagesRef.current.length) {
      const lastMsg = messages[messages.length - 1];
      if (lastMsg.role !== "user") {
        soundSystem.playReceive();
      }
    }
    prevMessagesRef.current = (messages as ChatMessage[]) || null;
  }, [messages]);

  const isNewConversation = !currentSession && (!messages || messages.length === 0);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isRenamingMobile, setIsRenamingMobile] = useState(false);
  const [mobileRenameValue, setMobileRenameValue] = useState("");
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const mobileRenameInputRef = useRef<HTMLInputElement>(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const isMobile = useIsMobile();
  const isCompact = useIsCompact();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;

    const handleScroll = () => {
      if (container.scrollTop < 100 && hasMore && !loadingMore) {
        loadMoreMessages();
      }
    };

    container.addEventListener("scroll", handleScroll);
    return () => container.removeEventListener("scroll", handleScroll);
  }, [hasMore, loadingMore, loadMoreMessages]);

  const lastUserMessageIndex = messages
    ? messages.reduce((acc, msg, idx) => (msg.role === "user" ? idx : acc), -1)
    : -1;
  const showError =
    Boolean(socketError && pendingMessage && lastUserMessageIndex !== -1);

  // Manejar el retroceso en dispositivos móviles para cerrar el chat en lugar de salir
  useEffect(() => {
    const handlePopState = () => {
      if (mobileShowChat) {
        setMobileShowChat(false);
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [mobileShowChat]);

  // Click outside para cerrar el menú en móvil
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Autofocus en el input de renombrar móvil
  useEffect(() => {
    if (isRenamingMobile && mobileRenameInputRef.current) {
      mobileRenameInputRef.current.focus();
      mobileRenameInputRef.current.select();
    }
  }, [isRenamingMobile]);

  const handleMobileRenameSubmit = () => {
    if (mobileRenameValue.trim() && currentSession) {
      handleRenameSession(currentSession.session_id, mobileRenameValue.trim());
    }
    setIsRenamingMobile(false);
  };

  const handleSend = useCallback(async (text: string) => {
    soundSystem.playSend();
    const newIndex = messages ? messages.length : 0;
    setNewMessageIds((prev) => new Set(prev).add(newIndex));

    await sendMessage(text, userProfile);
  }, [sendMessage, userProfile, messages]);

  const handleNewSession = () => {
    startNewSession();
    if (isMobile) {
      window.history.pushState({ chatOpen: true }, "");
      setMobileShowChat(true);
    }
  };

  const handleSelectSession = (session: any) => {
    selectSession(session);
    if (isMobile) {
      window.history.pushState({ chatOpen: true }, "");
      setMobileShowChat(true);
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (window.confirm("¿Estás seguro de eliminar esta conversación?")) {
      await deleteSession(sessionId);
    }
    if (isMobile && currentSession?.id === sessionId) {
      window.history.back();
    }
  };

  const handleRenameSession = (sessionId: string, newTitle: string) => {
    // Backend doesn't support renaming locally easily, so skip or add API call.
  };

  const handleBack = () => {
    // Esto disparará el evento popstate manejado arriba
    window.history.back();
  };

  const showWelcome = !currentSession && !isNewConversation && messages.length === 0;

  // ─── MOBILE LAYOUT ───
  if (isMobile) {
    return (
      <div className="h-[100dvh] relative overflow-hidden">
        {/* Nebula smoke background */}
        <div className="nebula-smoke">
          <div className="smoke-orb" />
          <div className="smoke-orb" />
          <div className="smoke-orb" />
          <div className="smoke-orb" />
          <div className="smoke-orb" />
        </div>

        <AnimatePresence mode="wait">
          {!mobileShowChat ? (
            <motion.div
              key="session-list"
              initial={{ x: -50, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -50, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="absolute inset-0"
            >
              <MobileSessionList
                sessions={sessions}
                onSelectSession={handleSelectSession}
                onNewSession={handleNewSession}
                onOpenProfile={() => setIsProfileOpen(true)}
              />
            </motion.div>
          ) : (
            <motion.div
              key="chat-view"
              initial={{ x: 50, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 50, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="absolute inset-0 flex flex-col z-10"
            >
              {/* Mobile Chat Header */}
              <div className="absolute top-0 left-0 right-0 z-[50] bg-white/45 backdrop-blur-xl backdrop-saturate-150 border-b border-white/0 px-3 py-3 flex items-center gap-2 pt-[env(safe-area-inset-top,12px)]">
                <motion.button
                  onClick={handleBack}
                  className="w-9 h-9 rounded-full glass flex items-center justify-center liquid-glass-hover flex-shrink-0"
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                >
                  <ChevronLeft className="w-5 h-5 text-sage-500" />
                </motion.button>
                <motion.div
                  className="w-9 h-9 rounded-full bg-gradient-to-br from-sage-300 to-sage-500 flex items-center justify-center shadow-sm"
                >
                  <Leaf className="w-4 h-4 text-primary-foreground" />
                </motion.div>

                <div className="flex-1 min-w-0 flex flex-col justify-center">
                  {isRenamingMobile ? (
                    <input
                      ref={mobileRenameInputRef}
                      value={mobileRenameValue}
                      onChange={(e) => setMobileRenameValue(e.target.value)}
                      onBlur={handleMobileRenameSubmit}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleMobileRenameSubmit();
                        if (e.key === "Escape") { setIsRenamingMobile(false); }
                      }}
                      className="text-base font-semibold bg-white/60 rounded-lg px-2 py-0.5 border border-sage-300/30 focus:outline-none focus:ring-1 focus:ring-sage-300/50 text-foreground w-full caret-[#2E7A63]"
                    />
                  ) : (
                    <>
                      <h2 className="text-base font-semibold text-foreground truncate mt-0.5">
                        {isNewConversation ? "Nueva conversación" : currentSession?.title || "SAGE"}
                      </h2>
                      <p className="text-xs text-sage-400">En línea</p>
                    </>
                  )}
                </div>

                {/* 3 dots menu */}
                {!isNewConversation && currentSession && !isRenamingMobile && (
                  <div className="relative flex-shrink-0 ml-1">
                    <motion.button
                      onClick={(e) => {
                        e.stopPropagation();
                        setMobileMenuOpen(!mobileMenuOpen);
                      }}
                      className="w-9 h-9 rounded-full glass flex items-center justify-center liquid-glass-hover"
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                    >
                      <MoreHorizontal className="w-5 h-5 text-sage-500" />
                    </motion.button>

                    <AnimatePresence>
                      {mobileMenuOpen && (
                        <motion.div
                          ref={mobileMenuRef}
                          initial={{ opacity: 0, scale: 0.85, y: -5 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.85, y: -5 }}
                          transition={{ type: "spring", stiffness: 450, damping: 22 }}
                          className="absolute right-0 top-full mt-2 z-[60] dropdown-glass rounded-2xl py-1.5 min-w-[160px] overflow-hidden shadow-lg"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-foreground hover:bg-sage-300/15 transition-colors duration-150"
                            onClick={() => {
                              setIsRenamingMobile(true);
                              setMobileRenameValue(currentSession.title);
                              setMobileMenuOpen(false);
                            }}
                          >
                            <Pencil className="w-4 h-4 text-sage-400" />
                            Renombrar
                          </button>
                          <button
                            className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-destructive hover:bg-destructive/10 transition-colors duration-150"
                            onClick={() => {
                              handleDeleteSession(currentSession.session_id);
                              setMobileMenuOpen(false);
                            }}
                          >
                            <Trash2 className="w-4 h-4" />
                            Eliminar
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto custom-scrollbar px-4 pt-[80px] pb-4 space-y-1 chat-pattern-bg w-full h-full">
                {isNewConversation && messages.length === 0 ? (
                  <div className="flex items-center justify-center h-full">
                    <motion.div
                      className="text-center"
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                    >
                      <motion.div
                        className="w-20 h-20 rounded-full bg-gradient-to-br from-sage-200 to-sage-400 flex items-center justify-center mx-auto mb-4 shadow-lg"
                        animate={{ scale: [1, 1.05, 1] }}
                        transition={{ duration: 2, repeat: Infinity }}
                      >
                        <Leaf className="w-9 h-9 text-primary-foreground" />
                      </motion.div>
                      <h3 className="text-xl font-semibold text-foreground mb-1">Escribe tu primer mensaje</h3>
                      <p className="text-base text-muted-foreground">
                        Tu mensaje será el título de esta conversación
                      </p>
                    </motion.div>
                  </div>
                ) : (
                  <>
                    <AnimatePresence>
                      {(messages || []).map((message, index) => {
                        const showSeparator =
                          index === 0 ||
                          new Date(message.timestamp).toDateString() !==
                          new Date(messages[index - 1]?.timestamp).toDateString();
                        return (
                          <div key={index}>
                            {showSeparator && <DateSeparator date={message.timestamp} />}
                            <ChatBubble
                              message={message}
                              isUser={message.role === "user"}
                              isNew={newMessageIds.has(index)}
                            />
                          </div>
                        );
                      })}
                    </AnimatePresence>
                    {isTyping && (
                      <div className="flex justify-start mb-2 mt-2">
                        <TypingIndicator />
                      </div>
                    )}
                    <div className="h-[120px] shrink-0" />
                    <div ref={messagesEndRef} />
                  </>
                )}
              </div>

              {/* Mobile Input */}
              <div className="absolute bottom-0 left-0 right-0 z-20 bg-white/45 backdrop-blur-xl backdrop-saturate-150 border-t border-white/0 pb-[env(safe-area-inset-bottom,8px)] pt-2">
                <ChatInput
                  onSend={handleSend}
                  disabled={false}
                  placeholder={isNewConversation && messages.length === 0 ? "Escribe para iniciar..." : "Escribe un mensaje..."}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <ProfileModal isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />
      </div>
    );
  }

  // ─── DESKTOP LAYOUT ───
  return (
    <div className="flex h-screen relative">
      <div className="nebula-smoke">
        <div className="smoke-orb" />
        <div className="smoke-orb" />
        <div className="smoke-orb" />
        <div className="smoke-orb" />
        <div className="smoke-orb" />
      </div>

      {/* Sidebar: compact on medium screens, full on large */}
      <ChatSidebar
        sessions={sessions}
        currentSession={currentSession}
        onSelectSession={handleSelectSession}
        onNewSession={handleNewSession}
        onDeleteSession={handleDeleteSession}
        onRenameSession={handleRenameSession}
        onOpenProfile={() => setIsProfileOpen(true)}
        compact={isCompact}
      />

      {/* Chat area */}
      <div className="flex-1 flex flex-col relative z-10 overflow-hidden">

        {/* Header Flotante Superior */}
        <div className="absolute top-0 left-0 right-0 z-[50] bg-white/45 backdrop-blur-xl backdrop-saturate-150 border-b border-white/40 px-5 py-3 flex items-center gap-3">
          <motion.div
            className="w-9 h-9 rounded-full bg-gradient-to-br from-sage-300 to-sage-500 flex items-center justify-center shadow-sm liquid-glass-hover flex-shrink-0"
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.95 }}
          >
            <Leaf className="w-4 h-4 text-primary-foreground" />
          </motion.div>

          <div className="flex-1 min-w-0 flex flex-col justify-center">
            {isRenamingMobile ? (
              <input
                ref={mobileRenameInputRef}
                value={mobileRenameValue}
                onChange={(e) => setMobileRenameValue(e.target.value)}
                onBlur={handleMobileRenameSubmit}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleMobileRenameSubmit();
                  if (e.key === "Escape") { setIsRenamingMobile(false); }
                }}
                className="text-sm font-semibold bg-white/60 rounded-lg px-2 py-0.5 border border-sage-300/30 focus:outline-none focus:ring-1 focus:ring-sage-300/50 text-foreground w-full caret-[#2E7A63]"
              />
            ) : (
              <>
                <h2 className="text-sm font-semibold text-foreground truncate mt-0.5">
                  {isNewConversation ? "Nueva conversación" : currentSession?.title || "SAGE"}
                </h2>
                <p className="text-xs text-sage-400">En línea</p>
              </>
            )}
          </div>

          {/* 3 dots menu (shown in compact mode) */}
          {!isNewConversation && currentSession && isCompact && !isRenamingMobile && (
            <div className="relative flex-shrink-0 ml-1">
              <motion.button
                onClick={(e) => {
                  e.stopPropagation();
                  setMobileMenuOpen(!mobileMenuOpen);
                }}
                className="w-9 h-9 rounded-full glass flex items-center justify-center liquid-glass-hover"
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.95 }}
              >
                <MoreHorizontal className="w-5 h-5 text-sage-500" />
              </motion.button>

              <AnimatePresence>
                {mobileMenuOpen && (
                  <motion.div
                    ref={mobileMenuRef}
                    initial={{ opacity: 0, scale: 0.85, y: -5 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.85, y: -5 }}
                    transition={{ type: "spring", stiffness: 450, damping: 22 }}
                    className="absolute right-0 top-full mt-2 z-[60] dropdown-glass rounded-2xl py-1.5 min-w-[160px] overflow-hidden shadow-lg"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-foreground hover:bg-sage-300/15 transition-colors duration-150"
                      onClick={() => {
                        setIsRenamingMobile(true);
                        setMobileRenameValue(currentSession.title);
                        setMobileMenuOpen(false);
                      }}
                    >
                      <Pencil className="w-4 h-4 text-sage-400" />
                      Renombrar
                    </button>
                    <button
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-destructive hover:bg-destructive/10 transition-colors duration-150"
                      onClick={() => {
                        handleDeleteSession(currentSession.session_id);
                        setMobileMenuOpen(false);
                      }}
                    >
                      <Trash2 className="w-4 h-4" />
                      Eliminar
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>

        {/* Messages / Welcome / New conversation */}
        <div
          ref={messagesContainerRef}
          className="flex-1 overflow-y-auto custom-scrollbar pt-[80px] pb-4 px-5 space-y-1 chat-pattern-bg"
        >
          {showWelcome ? (
            <div className="flex items-center justify-center h-full">
              <motion.div
                className="text-center"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: "spring", stiffness: 200, damping: 20 }}
              >
                <motion.div
                  className="text-6xl mb-4"
                  animate={{ y: [0, -8, 0] }}
                  transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
                >
                  🌿
                </motion.div>
                <h3 className="text-2xl font-bold text-sage-400 mb-2">¡Hola! Soy SAGE</h3>
                <p className="text-muted-foreground mb-6">Tu compañero universitario para acompañarte</p>
                <motion.button
                  onClick={handleNewSession}
                  className="px-6 py-3 rounded-2xl bg-gradient-to-r from-sage-400 to-sage-500 text-primary-foreground font-medium text-sm shadow-lg liquid-glass-hover"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  style={{ boxShadow: "0 8px 24px hsl(158 40% 40% / 0.3)" }}
                >
                  Iniciar conversación
                </motion.button>
              </motion.div>
            </div>
          ) : isNewConversation && messages.length === 0 ? (
            <div className="flex items-center justify-center h-full">
              <motion.div
                className="text-center"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 200, damping: 20 }}
              >
                <motion.div
                  className="w-16 h-16 rounded-full bg-gradient-to-br from-sage-200 to-sage-400 flex items-center justify-center mx-auto mb-4 shadow-lg"
                  animate={{ scale: [1, 1.05, 1] }}
                  transition={{ duration: 2, repeat: Infinity }}
                  style={{ boxShadow: "0 8px 30px hsl(158 40% 40% / 0.2)" }}
                >
                  <Leaf className="w-7 h-7 text-primary-foreground" />
                </motion.div>
                <h3 className="text-lg font-semibold text-foreground mb-1">Escribe tu primer mensaje</h3>
                <p className="text-sm text-muted-foreground">
                  Tu mensaje será el título de esta conversación
                </p>
              </motion.div>
            </div>
          ) : (
            <>
              {loadingMore && (
                <div className="flex justify-center py-2">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-sage-400"></div>
                </div>
              )}
              <AnimatePresence>
                {(messages || []).map((message, index) => {
                  const currentTimestamp = message.timestamp || message.created_at;
                  const prevTimestamp = index > 0 ? (messages[index - 1]?.timestamp || messages[index - 1]?.created_at) : null;

                  const showSeparator =
                    index === 0 ||
                    new Date(currentTimestamp).toDateString() !==
                    new Date(prevTimestamp).toDateString();

                  return (
                    <div key={index}>
                      {showSeparator && <DateSeparator date={currentTimestamp} />}
                      <ChatBubble
                        message={message}
                        isUser={message.role === "user"}
                        isNew={newMessageIds.has(index)}
                      />
                      {showError &&
                        index === lastUserMessageIndex &&
                        message.role === "user" && (
                          <div className="flex items-center justify-end mt-1 space-x-1">
                            <span className="text-xs text-destructive">
                              Error al enviar el mensaje, reintentando...
                            </span>
                            <button
                              onClick={retryPendingMessage}
                              className="text-destructive hover:text-destructive/80"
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
                  );
                })}
              </AnimatePresence>
              {isTyping && (
                <div className="flex justify-start mb-2 mt-2">
                  <TypingIndicator />
                </div>
              )}
              <div className="h-[120px] shrink-0" />
              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* Input Flotante Inferior */}
        {(currentSession || isNewConversation) && (
          <div className="absolute bottom-0 left-0 right-0 z-20 bg-white/45 backdrop-blur-xl backdrop-saturate-150 border-t border-white/10 pb-4 pt-2">
            <ChatInput
              onSend={handleSend}
              disabled={sending}
              placeholder={isNewConversation && messages.length === 0 ? "Escribe para iniciar la conversación..." : "Escribe un mensaje..."}
            />
          </div>
        )}
      </div>
      <ProfileModal isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />
    </div>
  );
};

export default ChatPage;

