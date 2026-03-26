import { useEffect, useState } from "react";

const ChatBubble = ({ message, isUser, delay = 0 }) => {
  const [visible, setVisible] = useState(delay === 0);

  useEffect(() => {
    if (delay > 0) {
      const timer = setTimeout(() => {
        setVisible(true);
      }, delay);
      return () => clearTimeout(timer);
    }
  }, [delay]);

  if (!visible) return null;

  return (
    <div
      className={`flex ${isUser ? "justify-end" : "justify-start"} mb-2 animate-fade-in`}
    >
      <div
        className={`chat-bubble ${isUser ? "chat-bubble-user" : "chat-bubble-sage"}`}
      >
        <p className="text-sm whitespace-pre-wrap">{message.content}</p>
      </div>
    </div>
  );
};

export default ChatBubble;
