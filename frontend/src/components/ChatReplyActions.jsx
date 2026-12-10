import { useRef, useState } from "react";

export default function ChatReplyActions({ message, onFeedback, onRegenerate, busy, regenerating }) {
  const [notice, setNotice] = useState("");
  const [rating, setRating] = useState(false);
  const saving = useRef(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(message.content);
      setNotice("Response copied.");
    } catch {
      setNotice("Clipboard unavailable. You can select the response text to copy it.");
    }
  }

  async function rate(value) {
    if (saving.current) return;
    saving.current = true;
    setRating(true);
    setNotice("");
    try {
      const feedback = message.feedback === value ? null : value;
      await onFeedback(feedback);
      setNotice(feedback ? "Feedback saved." : "Feedback removed.");
    } catch (problem) {
      setNotice(problem.message);
    } finally {
      saving.current = false;
      setRating(false);
    }
  }

  return (
    <>
      <div className="reply-actions" role="group" aria-label="Response actions">
        <button onClick={copy}>Copy response</button>
        {onRegenerate && <button onClick={onRegenerate} disabled={busy || rating}>
          {regenerating ? "Regenerating…" : "Regenerate response"}
        </button>}
        {message.response_id && (
          <>
            <button onClick={() => rate("helpful")} aria-pressed={message.feedback === "helpful"} disabled={rating || regenerating}>Helpful</button>
            <button onClick={() => rate("unhelpful")} aria-pressed={message.feedback === "unhelpful"} disabled={rating || regenerating}>Unhelpful</button>
          </>
        )}
      </div>
      <p className="reply-notice" role="status">{notice}</p>
    </>
  );
}
