const TypingIndicator = () => {
  return (
    <div className="flex justify-start mb-2">
      <div className="chat-bubble chat-bubble-sage">
        <div className="typing-indicator">
          <div className="typing-dot" style={{ animationDelay: "0ms" }}></div>
          <div className="typing-dot" style={{ animationDelay: "150ms" }}></div>
          <div className="typing-dot" style={{ animationDelay: "300ms" }}></div>
        </div>
      </div>
    </div>
  );
};

export default TypingIndicator;
