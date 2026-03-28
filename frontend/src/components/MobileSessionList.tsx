import { Plus, Search, MessageCircle, User } from "lucide-react";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useProfileImage } from "../hooks/useProfileImage";

interface Session {
  session_id: string;
  id?: string;
  title: string;
  lastMessage?: string;
  updatedAt?: string;
}

interface MobileSessionListProps {
  sessions: Session[];
  onSelectSession: (session: Session) => void;
  onNewSession: () => void;
  onOpenProfile?: () => void;
}

const getAvatarColor = (id: string) => {
  const colors = [
    "from-sage-300 to-sage-500",
    "from-sage-100 to-sage-300",
    "from-sage-200 to-sage-400",
    "from-sage-50 to-sage-200",
    "from-sage-400 to-sage-500",
  ];
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = id.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
};

const getInitials = (title: string) => {
  return title
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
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

const MobileSessionList = ({ sessions, onSelectSession, onNewSession, onOpenProfile }: MobileSessionListProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const { profileImage } = useProfileImage();

  const filteredSessions = sessions.filter((s) =>
    s.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex flex-col h-screen relative z-10">
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 z-20 bg-white/45 backdrop-blur-xl backdrop-saturate-150 border-b border-white/0 px-5 pt-[env(safe-area-inset-top,12px)] pb-3">
        <div className="flex items-center justify-between mb-4 pt-3">
          <h1 className="text-2xl font-bold text-foreground tracking-tight">Mensajes</h1>
          <div className="flex items-center gap-2">
            <motion.button
              onClick={onOpenProfile}
              className="w-10 h-10 rounded-full bg-gradient-to-br from-sage-200 to-sage-400 flex items-center justify-center shadow-md border-2 border-white/50 liquid-glass-hover overflow-hidden"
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
              className="w-10 h-10 rounded-full glass flex items-center justify-center liquid-glass-hover"
              whileHover={{ scale: 1.12 }}
              whileTap={{ scale: 0.9 }}
            >
              <Plus className="w-5 h-5 text-sage-400" />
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
            className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-muted/50 border-0 text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-sage-300/40 caret-[#2E7A63] transition-all duration-200"
          />
        </div>
      </div>

      {/* Session list */}
      <div className="flex-1 overflow-y-auto custom-scrollbar px-3 pt-[150px] pb-4 w-full h-full">
        <AnimatePresence mode="popLayout">
          {filteredSessions.map((session) => (
            <motion.div
              key={session.session_id}
              layout
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex items-center gap-3 px-3 py-4 rounded-2xl cursor-pointer mb-1 active:bg-sage-400/15 transition-colors duration-150"
              onClick={() => onSelectSession(session)}
            >
              <div
                className={`w-14 h-14 rounded-full bg-gradient-to-br ${getAvatarColor(session.session_id)} flex items-center justify-center flex-shrink-0 shadow-sm`}
              >
                <span className="text-base font-semibold text-primary-foreground">
                  {getInitials(session.title)}
                </span>
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="text-base font-medium truncate text-foreground">
                    {session.title}
                  </span>
                  <span className="text-xs text-muted-foreground flex-shrink-0 ml-2">
                    {formatTime(session.updatedAt)}
                  </span>
                </div>
                {session.lastMessage && (
                  <p className="text-sm text-muted-foreground truncate mt-0.5">
                    {session.lastMessage}
                  </p>
                )}
              </div>

              {/* Chevron */}
              <svg className="w-4 h-4 text-muted-foreground/40 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </motion.div>
          ))}
        </AnimatePresence>

        {filteredSessions.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <MessageCircle className="w-12 h-12 text-muted-foreground/40 mb-3" />
            <p className="text-base text-muted-foreground">
              {searchQuery ? "Sin resultados" : "No hay conversaciones"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default MobileSessionList;

