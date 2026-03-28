import { useState, useRef, useEffect } from "react";
import { Send } from "lucide-react";

interface ChatInputProps {
  onSend: (message: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

const ChatInput = ({ onSend, disabled, placeholder = "Mensaje" }: ChatInputProps) => {
  const [message, setMessage] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (message.trim() && !disabled) {
      onSend(message.trim());
      setMessage("");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  // Auto-resize textarea y control dinámico del scrollbar
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = "auto"; // Resetea la altura para recalcular
      const scrollHeight = textarea.scrollHeight;
      
      // Ajusta la altura respetando el máximo de 120px
      textarea.style.height = Math.min(scrollHeight, 120) + "px";
      
      // Oculta la barra de scroll a menos que el contenido supere los 120px
      textarea.style.overflowY = scrollHeight > 120 ? "auto" : "hidden";
    }
  }, [message]);

  return (
    <div className="px-5">
      <form onSubmit={handleSubmit} className="flex items-end gap-2">
        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            disabled={disabled}
            className="w-full resize-none overflow-hidden rounded-2xl bg-white/50 backdrop-blur-md border border-white/60 shadow-sm pl-4 pr-2 py-3 text-base md:text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-sage-300/50 focus:border-sage-300/50 caret-[#2E7A63] transition-all duration-200 custom-scrollbar"
            style={{ minHeight: "44px", maxHeight: "120px" }}
          />
        </div>
        <button
          type="submit"
          disabled={disabled || !message.trim()}
          className="w-11 h-11 rounded-full bg-sage-400 hover:bg-sage-500 disabled:opacity-30 disabled:hover:bg-sage-400 flex items-center justify-center shadow-md transition-all duration-200 hover:scale-105 active:scale-95 flex-shrink-0"
        >
          <Send className="w-4 h-4 text-primary-foreground ml-0.5" />
        </button>
      </form>
    </div>
  );
};

export default ChatInput;