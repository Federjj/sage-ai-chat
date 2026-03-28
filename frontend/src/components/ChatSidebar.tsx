import { Plus, MoreHorizontal, Pencil, Trash2, MessageCircle, Search, User } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useProfileImage } from "../hooks/useProfileImage";

interface Session {
  session_id: string;
  id?: string;
  title: string;
  lastMessage?: string;
  updatedAt?: string;
}

interface ChatSidebarProps {
  sessions: Session[];
  currentSession: Session | null;
  onSelectSession: (session: Session) => void;
  onNewSession: () => void;
  onDeleteSession: (sessionId: string) => void;
  onRenameSession?: (sessionId: string, newTitle: string) => void;
  onOpenProfile?: () => void;
  compact?: boolean;
}

const getAvatarColor = (id: string | number) => {
  if (!id) return "from-sage-300 to-sage-500";
  const strId = String(id);
  const colors = [
    "from-sage-300 to-sage-500",
    "from-sage-100 to-sage-300",
    "from-sage-200 to-sage-400",
    "from-sage-50 to-sage-200",
    "from-sage-400 to-sage-500",
  ];
  let hash = 0;
  for (let i = 0; i < strId.length; i++) {
    hash = strId.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
};

const getInitials = (title: string) => {
  if (!title) return "SA";
  return String(title)
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0] || "")
    .join("")
    .toUpperCase()
    .slice(0, 2);
};

const formatTime = (dateStr?: string) => {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return date.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
  if (diffDays === 1) return "Ayer";
  if (diffDays < 7) return date.toLocaleDateString("es", { weekday: "short" });
  return date.toLocaleDateString("es", { day: "numeric", month: "short" });
};

const ChatSidebar = ({
  sessions,
  currentSession,
  onSelectSession,
  onNewSession,
  onDeleteSession,
  onRenameSession,
  onOpenProfile,
  compact = false,
}: ChatSidebarProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const { profileImage } = useProfileImage();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [tooltipId, setTooltipId] = useState<string | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const menuRef = useRef<HTMLDivElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);

  const filteredSessions = sessions.filter((s) =>
    s.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpenId(null);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    if (renamingId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renamingId]);

  const handleRenameSubmit = (sessionId: string) => {
    if (renameValue.trim() && onRenameSession) {
      onRenameSession(sessionId, renameValue.trim());
    }
    setRenamingId(null);
    setRenameValue("");
  };

  const handleTooltipEnter = (e: React.MouseEvent, session: Session) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setTooltipPos({ x: rect.right + 8, y: rect.top + rect.height / 2 });
    setTooltipId(session.session_id);
  };

  // Compact mode: only avatars
  if (compact) {
    return (
      <div className="w-[72px] h-screen relative border-r border-border/30 bg-gradient-to-b from-white/90 via-sage-50/40 to-white/70 flex flex-col items-center py-4 gap-2 overflow-y-auto custom-scrollbar">
        <div className="flex flex-col items-center gap-2 mb-2">
          <motion.button
            onClick={onOpenProfile}
            className="w-11 h-11 rounded-full bg-gradient-to-br from-sage-200 to-sage-400 flex items-center justify-center shadow-md border-2 border-white/50 liquid-glass-hover overflow-hidden flex-shrink-0"
            title="Perfil"
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
          >
            {profileImage ? (
              <img src={profileImage} alt="Perfil" className="w-full h-full object-cover" />
            ) : (
              <User className="w-5 h-5 text-primary-foreground" />
            )}
          </motion.button>
          
          <motion.button
            onClick={onNewSession}
            className="w-11 h-11 rounded-full glass flex items-center justify-center liquid-glass-hover flex-shrink-0"
            title="Nueva conversación"
            whileHover={{ scale: 1.12 }}
            whileTap={{ scale: 0.9 }}
          >
            <Plus className="w-5 h-5 text-sage-400" />
          </motion.button>
        </div>

        {sessions.map((session) => {
          const isActive = currentSession?.session_id === session.session_id;
          return (
            <motion.button
              key={session.session_id}
              onClick={() => onSelectSession(session)}
              className={`w-11 h-11 rounded-full bg-gradient-to-br ${getAvatarColor(session.session_id)} flex items-center justify-center flex-shrink-0 shadow-sm liquid-glass-hover ${isActive ? "ring-2 ring-sage-400/50 ring-offset-2 ring-offset-white/50" : ""}`}
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.95 }}
              onMouseEnter={(e) => handleTooltipEnter(e, session)}
              onMouseLeave={() => setTooltipId(null)}
            >
              <span className="text-xs font-semibold text-primary-foreground">
                {getInitials(session.title)}
              </span>
            </motion.button>
          );
        })}

        {/* Tooltip */}
        <AnimatePresence>
          {tooltipId && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9, x: -5 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.9, x: -5 }}
              transition={{ type: "spring", stiffness: 400, damping: 25 }}
              className="fixed z-[100] dropdown-glass rounded-xl px-3 py-2 text-xs font-medium text-foreground max-w-[200px] pointer-events-none"
              style={{ left: tooltipPos.x, top: tooltipPos.y, transform: "translateY(-50%)" }}
            >
              {sessions.find((s) => s.session_id === tooltipId)?.title}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  // Full mode
  return (
    <div className="w-80 h-screen relative border-r border-border/30 bg-gradient-to-b from-white/90 via-sage-50/40 to-white/70 overflow-hidden">
      
      <div className="absolute top-0 left-0 right-0 z-20 p-4 pb-3 bg-white/10 backdrop-blur-xl backdrop-saturate-150 border-b border-white/20">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-xl font-semibold text-foreground tracking-tight">Mensajes</h1>
          <div className="flex items-center gap-2">
            <motion.button
              onClick={onOpenProfile}
              className="w-8 h-8 rounded-full bg-gradient-to-br from-sage-200 to-sage-400 flex items-center justify-center shadow-md border border-white/50 liquid-glass-hover overflow-hidden focus:outline-none"
              title="Perfil"
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
            >
              {profileImage ? (
                <img src={profileImage} alt="Perfil" className="w-full h-full object-cover" />
              ) : (
                <User className="w-4 h-4 text-primary-foreground" />
              )}
            </motion.button>
          
            <motion.button
              onClick={onNewSession}
              className="w-8 h-8 rounded-full glass flex items-center justify-center liquid-glass-hover"
              title="Nueva conversación"
              whileHover={{ scale: 1.12 }}
              whileTap={{ scale: 0.9 }}
            >
              <Plus className="w-4 h-4 text-sage-400" />
            </motion.button>
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar"
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-muted/50 border-0 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-sage-300/40 caret-[#2E7A63] transition-all duration-200"
          />
        </div>
      </div>

      <div className="h-full overflow-y-auto custom-scrollbar pt-[136px] px-2 pb-4">
        <AnimatePresence mode="popLayout">
          {filteredSessions.map((session) => {
            const isActive = currentSession?.session_id === session.session_id;

            return (
              <motion.div
                key={session.session_id}
                layout
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20, transition: { duration: 0.2 } }}
                className={`relative flex items-center gap-3 px-3 py-3 rounded-2xl cursor-pointer mb-0.5 group liquid-glass-hover
                  ${isActive ? "bg-sage-400/15 border border-sage-300/20" : ""}
                `}
                onClick={() => onSelectSession(session)}
                onMouseEnter={(e) => {
                  setHoveredId(session.session_id);
                  handleTooltipEnter(e, session);
                }}
                onMouseLeave={() => {
                  setHoveredId(null);
                  setTooltipId(null);
                }}
              >
                <div
                  className={`w-11 h-11 rounded-full bg-gradient-to-br ${getAvatarColor(session.session_id)} flex items-center justify-center flex-shrink-0 shadow-sm`}
                >
                  <span className="text-sm font-semibold text-primary-foreground">
                    {getInitials(session.title)}
                  </span>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    {renamingId === session.session_id ? (
                      <input
                        ref={renameInputRef}
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onBlur={() => handleRenameSubmit(session.session_id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleRenameSubmit(session.session_id);
                          if (e.key === "Escape") { setRenamingId(null); setRenameValue(""); }
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="text-sm font-medium bg-muted/60 rounded-lg px-2 py-0.5 border border-sage-300/30 focus:outline-none focus:ring-1 focus:ring-sage-300/50 text-foreground w-full mr-2 caret-[#2E7A63]"
                      />
                    ) : (
                      <span className={`text-sm font-medium truncate ${isActive ? "text-sage-500" : "text-foreground"}`}>
                        {session.title}
                      </span>
                    )}
                    <span className="text-xs text-muted-foreground flex-shrink-0 ml-2">
                      {formatTime(session.updatedAt)}
                    </span>
                  </div>
                  {session.lastMessage && (
                    <p className="text-xs text-muted-foreground truncate mt-0.5">
                      {session.lastMessage}
                    </p>
                  )}
                </div>

                <AnimatePresence>
                  {hoveredId === session.session_id && renamingId !== session.session_id && (
                    <motion.button
                      initial={{ opacity: 0, scale: 0.7 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.7 }}
                      transition={{ type: "spring", stiffness: 400, damping: 20 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuOpenId(menuOpenId === session.session_id ? null : session.session_id);
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full glass flex items-center justify-center liquid-glass-hover z-10"
                    >
                      <MoreHorizontal className="w-4 h-4 text-muted-foreground" />
                    </motion.button>
                  )}
                </AnimatePresence>

                <AnimatePresence>
                  {menuOpenId === session.session_id && (
                    <motion.div
                      ref={menuRef}
                      initial={{ opacity: 0, scale: 0.85, y: -5 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.85, y: -5 }}
                      transition={{ type: "spring", stiffness: 450, damping: 22 }}
                      className="absolute right-0 top-full mt-1 z-50 dropdown-glass rounded-2xl py-1.5 min-w-[160px] overflow-hidden"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-foreground hover:bg-sage-300/15 transition-colors duration-150"
                        onClick={() => {
                          setRenamingId(session.session_id);
                          setRenameValue(session.title);
                          setMenuOpenId(null);
                        }}
                      >
                        <Pencil className="w-3.5 h-3.5 text-sage-400" />
                        Renombrar
                      </button>
                      <button
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-destructive hover:bg-destructive/10 transition-colors duration-150"
                        onClick={() => {
                          onDeleteSession(session.session_id);
                          setMenuOpenId(null);
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Eliminar
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {filteredSessions.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <MessageCircle className="w-10 h-10 text-muted-foreground/40 mb-3" />
            <p className="text-sm text-muted-foreground">
              {searchQuery ? "Sin resultados" : "No hay conversaciones"}
            </p>
          </div>
        )}
      </div>

      <AnimatePresence>
        {tooltipId && !menuOpenId && !renamingId && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, x: -5 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.9, x: -5 }}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
            className="fixed z-[100] dropdown-glass rounded-xl px-3 py-2 text-xs font-medium text-foreground max-w-[200px] pointer-events-none"
            style={{ left: tooltipPos.x, top: tooltipPos.y, transform: "translateY(-50%)" }}
          >
            {sessions.find((s) => s.session_id === tooltipId)?.title}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ChatSidebar;

