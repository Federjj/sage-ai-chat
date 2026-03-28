import { useEffect, useState } from "react";
import { motion } from "framer-motion";

export interface ChatMessage {
  content: string;
  role: string;
  timestamp: Date;
}

const formatTime12h = (dateInput: Date | string | undefined | null) => {
  if (!dateInput) return "";
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("es", { hour: "numeric", minute: "2-digit", hour12: true });
};

interface ChatBubbleProps {
  message: ChatMessage;
  isUser: boolean;
  delay?: number;
  isNew?: boolean;
}

const ChatBubble = ({ message, isUser, delay = 0, isNew = false }: ChatBubbleProps) => {
  const [visible, setVisible] = useState(delay === 0);

  useEffect(() => {
    if (delay > 0) {
      const timer = setTimeout(() => setVisible(true), delay);
      return () => clearTimeout(timer);
    }
  }, [delay]);

  if (!visible) return null;

  return (
    <motion.div
      className={`flex flex-col ${isUser ? "items-end" : "items-start"} mb-1`}
      initial={
        isNew
          ? { opacity: 0, y: 20, scaleY: isUser ? 1.15 : 1.05 }
          : { opacity: 0, y: 10, scale: 0.95 }
      }
      animate={{ opacity: 1, scale: 1, y: 0, scaleX: 1, scaleY: 1 }}
      transition={
        isNew
          ? { type: "spring" as const, stiffness: 200, damping: 18, mass: 0.8 }
          : { duration: 0.3, ease: [0.34, 1.56, 0.64, 1] as [number, number, number, number] }
      }
    >
      <div className={`flex ${isUser ? "justify-end" : "justify-start"} w-full`}>
        {!isUser && (
          <div className="w-7 h-7 rounded-full bg-sage-300 flex items-center justify-center mr-2 mt-auto mb-1 flex-shrink-0">
            <span className="text-xs font-semibold text-primary-foreground">S</span>
          </div>
        )}
        <div
          className={`${isUser ? "bubble-user bubble-user-hover" : "bubble-sage bubble-sage-hover"} cursor-default`}
        >
          <p className="text-sm leading-relaxed whitespace-pre-wrap relative z-10">{message.content}</p>
        </div>
      </div>
      <span className={`text-[0.6rem] text-muted-foreground/60 mt-0.5 px-1 ${isUser ? "text-right" : "text-left ml-9"}`}>
        {formatTime12h(message.timestamp || (message as any).created_at)}
      </span>
    </motion.div>
  );
};

export default ChatBubble;
