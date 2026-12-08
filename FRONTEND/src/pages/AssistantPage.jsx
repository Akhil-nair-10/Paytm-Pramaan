import { useState } from "react";
import toast from "react-hot-toast";
import { MessageSquareText, Send, Sparkles } from "lucide-react";
import api from "../services/api";
import Shell from "../components/layout/Shell";

const SUGGESTED_QUESTIONS = [
  "How much did I earn last month?",
  "Which platform contributed most?",
  "Why are some payouts unmatched?",
  "What additional documents should I upload?",
];

export default function AssistantPage() {
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");
  const [isSending, setIsSending] = useState(false);

  const sendQuestion = async (promptText) => {
    const trimmed = promptText.trim();

    if (!trimmed || isSending) {
      return;
    }

    setMessages((previous) => [...previous, { role: "user", text: trimmed }]);
    setQuestion("");
    setIsSending(true);

    try {
      const response = await api.post("/assistant/chat", {
        question: trimmed,
      });

      setMessages((previous) => [
        ...previous,
        { role: "assistant", text: response.data.data.answer },
      ]);
    } catch (error) {
      toast.error(error.response?.data?.message || "Assistant unavailable");
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    sendQuestion(question);
  };

  return (
    <Shell
      title="AI Assistant"
      subtitle="Ask questions grounded strictly in your uploaded financial records"
    >
      <section className="panel assistant">
        <div className="assistant__header">
          <div className="assistant__title">
            <span className="assistant__badge-icon">
              <Sparkles size={16} />
            </span>
            <div>
              <h2>Pramaan Financial Assistant</h2>
              <p className="panel__subtitle">
                Responses are derived exclusively from your uploaded statements
                and extracted records.
              </p>
            </div>
          </div>
          <span className="count-pill">Data-grounded</span>
        </div>

        <div className="messages" role="log" aria-live="polite">
          {messages.length > 0 ? (
            messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`message message--${message.role}`}
              >
                {message.text}
              </div>
            ))
          ) : (
            <div className="messages__empty">
              <MessageSquareText size={24} />
              <strong>Ask about your earnings, payouts or documents</strong>
              <span>
                Select a suggested question below or type your own query.
              </span>
            </div>
          )}

          {isSending && (
            <div className="message message--assistant message--thinking">
              Analyzing your financial records…
            </div>
          )}
        </div>

        <div className="suggestions" aria-label="Suggested questions">
          {SUGGESTED_QUESTIONS.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              disabled={isSending}
              onClick={() => sendQuestion(suggestion)}
            >
              {suggestion}
            </button>
          ))}
        </div>

        <form className="assistant__composer" onSubmit={handleSubmit}>
          <input
            type="text"
            value={question}
            placeholder="Ask about your financial records…"
            onChange={(event) => setQuestion(event.target.value)}
          />
          <button
            type="submit"
            className="primary"
            disabled={isSending || !question.trim()}
          >
            <Send size={15} />
            <span>Send</span>
          </button>
        </form>
      </section>
    </Shell>
  );
}
