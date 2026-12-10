import { useEffect, useRef, useState } from "react";
import { API_URL } from "../config.js";
import Icon from "../components/Icon.jsx";
import { Logo } from "../components/Nav.jsx";
import ChatExercises from "../components/ChatExercises.jsx";
import ChatReplyActions from "../components/ChatReplyActions.jsx";
import { suggestedReplies } from "../chatSuggestions.js";
import "../ChatInteractions.css";

const STARTERS = [
  ["sun", "Ease some stress", "I'm feeling stressed"],
  ["chat", "Talk through loneliness", "I'm feeling lonely"],
  ["spark", "Find a little motivation", "I need some motivation"],
];

export default function ChatPage({
  token, conversations, setConversations, activeId, setActiveId, onNavigate,
  onSessionExpired, historyStatus, setHistoryStatus, visiblePage, message, setMessage,
  clearing, onBusyChange,
}) {
  const [pendingId, setPendingId] = useState(null);
  const [regenerating, setRegenerating] = useState(false);
  const [replyError, setReplyError] = useState(null);
  const [exerciseOpen, setExerciseOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [historyAttempt, setHistoryAttempt] = useState(0);
  const [deleteError, setDeleteError] = useState("");
  const nextLocalId = useRef(0);
  const historyDialog = useRef(null);
  const exerciseDialog = useRef(null);
  const bottomRef = useRef(null);
  const composerInput = useRef(null);
  const activeRequest = useRef(false);
  const active = conversations.find(({ id }) => id === activeId);
  const messages = active?.messages ?? [];
  const loading = pendingId !== null;
  const lastResponse = messages.at(-1);
  const latestPrompt = messages.at(-2);
  const replies = !loading && lastResponse?.role === "ai" && lastResponse.can_regenerate !== false
    && latestPrompt?.role === "user" ? suggestedReplies(latestPrompt.content) : [];

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    let ignore = false;
    setHistoryStatus("loading");

    async function loadChats() {
      try {
        const response = await fetch(`${API_URL}/conversations`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (ignore) return;
        if (response.status === 401) {
          onSessionExpired();
        } else if (response.ok) {
          const saved = await response.json();
          if (ignore) return;
          setConversations((current) => [
            ...current,
            ...saved.filter(({ id }) => !current.some((chat) => chat.id === id)),
          ]);
          setHistoryStatus("ready");
        } else {
          setHistoryStatus("error");
        }
      } catch {
        if (!ignore) setHistoryStatus("error");
      } finally {
        clearTimeout(timeout);
      }
    }

    loadChats();
    return () => {
      ignore = true;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [token, historyAttempt, onSessionExpired, setConversations, setHistoryStatus]);

  useEffect(() => {
    if (visiblePage) bottomRef.current?.scrollIntoView({ block: "nearest" });
    else {
      historyDialog.current?.close();
      exerciseDialog.current?.close();
    }
  }, [messages.length, pendingId, activeId, visiblePage]);

  const query = search.trim().toLowerCase();
  const visible = conversations.filter(({ title, messages }) =>
    title.toLowerCase().includes(query) || messages.some(({ content }) => content.toLowerCase().includes(query)),
  );

  function openChat(id) {
    setActiveId(id);
    historyDialog.current?.close();
  }

  function removeChat(id) {
    setConversations((current) => current.filter((chat) => chat.id !== id));
    setActiveId((current) => current === id ? null : current);
  }

  async function deleteConversation(id) {
    setDeleteError("");
    if (String(id).startsWith("local-")) {
      removeChat(id);
      return;
    }
    if (!window.confirm("Delete this conversation? This cannot be undone.")) return;
    try {
      const response = await fetch(`${API_URL}/conversations/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.status === 401) onSessionExpired();
      else if (response.ok) removeChat(id);
      else setDeleteError("Unable to delete this conversation. Please try again.");
    } catch {
      setDeleteError("Unable to reach the server. Please try again.");
    }
  }

  function addMessage(id, role, content) {
    setConversations((current) => current.map((chat) =>
      chat.id === id ? { ...chat, messages: [...chat.messages, { role, content }] } : chat,
    ));
  }

  function replaceConversation(saved, previousId) {
    setConversations((current) => [saved, ...current.filter((chat) => chat.id !== previousId && chat.id !== saved.id)]);
    setActiveId((current) => current === previousId ? saved.id : current);
  }

  async function replyAction(index, responseId, action, data = {}) {
    const response = await fetch(`${API_URL}/conversations/${activeId}/messages/${index}/${action}`, {
      method: action === "feedback" ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ response_id: responseId, ...data }),
      signal: AbortSignal.timeout(30000),
    });
    if (response.status === 401) onSessionExpired();
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(typeof body.detail === "string" ? body.detail : "The response could not be updated.");
    }
    return response.json();
  }

  async function saveFeedback(index, responseId, feedback) {
    let saved;
    try {
      saved = await replyAction(index, responseId, "feedback", { feedback });
    } catch (error) {
      throw new Error(["TimeoutError", "TypeError"].includes(error.name)
        ? "Couldn’t save feedback. Please try again." : error.message);
    }
    setConversations((current) => current.map((chat) => chat.id === activeId ? {
      ...chat,
      messages: chat.messages.map((item, position) => position === index && item.response_id === responseId
        ? saved : item),
    } : chat));
  }

  async function regenerate(index, responseId) {
    if (activeRequest.current || clearing) return;
    activeRequest.current = true;
    onBusyChange(true);
    setPendingId(activeId);
    setRegenerating(true);
    setReplyError(null);
    try {
      replaceConversation(await replyAction(index, responseId, "regenerate"), activeId);
    } catch (error) {
      setReplyError({ id: activeId, text: ["TimeoutError", "TypeError"].includes(error.name)
        ? "Couldn’t regenerate the reply. Please try again." : error.message });
    } finally {
      activeRequest.current = false;
      onBusyChange(false);
      setPendingId(null);
      setRegenerating(false);
    }
  }

  async function sendMessage(text) {
    const userText = text.trim();
    if (!userText || activeRequest.current || clearing) return;
    activeRequest.current = true;
    onBusyChange(true);

    const id = activeId ?? `local-${++nextLocalId.current}`;
    const creating = String(id).startsWith("local-");
    if (activeId === null) {
      const title = userText.length > 40 ? `${userText.slice(0, 40)}…` : userText;
      setConversations((current) => [{ id, title, messages: [] }, ...current]);
      setActiveId(id);
    }

    addMessage(id, "user", userText);
    setReplyError(null);
    setMessage("");
    setPendingId(id);
    const path = creating ? "/conversations" : `/conversations/${id}/messages`;

    try {
      const response = await fetch(`${API_URL}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message: userText }),
      });

      if (response.status === 401) {
        onSessionExpired();
      } else if (response.ok) {
        replaceConversation(await response.json(), id);
      } else if (response.status === 422) {
        addMessage(id, "error", "That message couldn’t be sent. Please try a shorter one.");
      } else if (response.status === 429 || response.status === 503) {
        const data = await response.json().catch(() => ({}));
        const fallback = response.status === 429 ? "Please wait a moment and try again."
          : "Chat replies are temporarily unavailable. Please try again in a moment.";
        addMessage(id, "error", typeof data.detail === "string" ? data.detail : fallback);
      } else {
        addMessage(id, "error", "Something went wrong. Please try again.");
      }
    } catch {
      addMessage(id, "error", "Unable to connect to the server.");
    } finally {
      activeRequest.current = false;
      onBusyChange(false);
      setPendingId(null);
    }
  }

  function renderHistory(isDialog = false) {
    return (
      <>
        <div className="history-heading">
          <h2>Conversations</h2>
          {isDialog && <button className="icon-button" onClick={() => historyDialog.current.close()} aria-label="Close history"><Icon name="close" /></button>}
        </div>
        <button className="btn btn-outline new-chat" onClick={() => openChat(null)}>
          <Icon name="plus" size={17} /> New conversation
        </button>
        <input type="search" className="search" placeholder="Search conversations" aria-label="Search conversations"
          value={search} onChange={(event) => setSearch(event.target.value)} />
        <div className="conversation-list">
          {deleteError && <p className="sidebar-empty" role="alert">{deleteError}</p>}
          {historyStatus === "loading" && <p className="sidebar-empty" role="status">Loading conversations…</p>}
          {historyStatus === "error" && (
            <div className="sidebar-empty" role="status">
              <p>Saved conversations are unavailable.</p>
              <button className="text-link" onClick={() => setHistoryAttempt((attempt) => attempt + 1)}>Try again</button>
            </div>
          )}
          {historyStatus === "ready" && !visible.length && (
            <p className="sidebar-empty">{conversations.length ? "No conversations match your search." : "No conversations yet."}</p>
          )}
          {visible.map(({ id, title }) => (
            <div key={id} className={`conversation-row ${id === activeId ? "active" : ""}`}>
              <button className="conversation-item" onClick={() => openChat(id)} title={title}
                aria-current={id === activeId ? "true" : undefined}>{title}</button>
              <button className="conversation-delete" aria-label={`Delete ${title}`}
                disabled={clearing || id === pendingId || historyStatus === "loading"} onClick={() => deleteConversation(id)}><Icon name="trash" size={16} /></button>
            </div>
          ))}
        </div>
        <p className="sidebar-note">Conversations are saved to your account.</p>
        <button className="sidebar-link" onClick={() => {
          historyDialog.current?.close();
          onNavigate("profile");
        }}>Settings &amp; Privacy</button>
      </>
    );
  }

  return (
    <main className="chat-layout">
      <aside className="sidebar history-sidebar" aria-label="Conversations">{renderHistory()}</aside>
      <dialog className="history-dialog" aria-label="Conversation history" ref={historyDialog}>{renderHistory(true)}</dialog>
      <dialog className="chat-exercise-dialog" aria-labelledby="chat-exercise-title" ref={exerciseDialog}
        onClose={() => setExerciseOpen(false)}>
        <header>
          <h2 id="chat-exercise-title">Take a moment</h2>
          <button className="icon-button" aria-label="Close exercises" onClick={() => exerciseDialog.current.close()}><Icon name="close" /></button>
        </header>
        {exerciseOpen && <ChatExercises />}
      </dialog>
      <section className="conversation">
        <header className="conversation-header">
          <button className="btn btn-outline btn-small menu-button" aria-haspopup="dialog"
            onClick={() => historyDialog.current.showModal()}><Icon name="history" size={17} /> History</button>
          <h1 className="conversation-title" title={active?.title}>{active?.title ?? "New conversation"}</h1>
          <button className="btn btn-outline btn-small exercises-button" aria-haspopup="dialog" onClick={() => {
            setExerciseOpen(true);
            exerciseDialog.current.showModal();
          }}><Icon name="sun" size={17} /> Exercises</button>
        </header>

        <div className="conversation-body">
          <div className="conversation-inner">
            {messages.length === 0 ? (
              <div className="welcome">
                <span className="companion-mark"><Logo /></span>
                <h2>What’s on your mind?</h2>
                <p>Share what you’re feeling, or start with one of these prompts.</p>
                <div className="suggestions">
                  {STARTERS.map(([icon, title, text]) => (
                    <button key={title} className="chip" disabled={loading || clearing} onClick={() => sendMessage(text)}>
                      <Icon name={icon} /><span>{title}</span><Icon name="arrow" size={16} />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="messages" role="log" aria-label="Messages">
                {messages.map((item, index) => (
                  item.role === "user" ? <div key={index} className="msg msg-user">{item.content}</div> : (
                    <div key={`${activeId}-${index}-${item.response_id ?? ""}`} className={`msg msg-solace ${item.role === "error" ? "msg-error" : ""}`}>
                      <div className="msg-label"><Logo />{item.role === "error" ? "Delivery issue" : "Solace"}</div>
                      <div className="msg-text">{item.content}</div>
                      {item.role === "ai" && <ChatReplyActions message={item}
                        onFeedback={(value) => saveFeedback(index, item.response_id, value)}
                        onRegenerate={item.can_regenerate && item === lastResponse && !String(activeId).startsWith("local-")
                          ? () => regenerate(index, item.response_id) : undefined}
                        busy={loading || clearing} regenerating={regenerating && pendingId === activeId && item === lastResponse} />}
                    </div>
                  )
                ))}
                {loading && pendingId === activeId && !regenerating && (
                  <div className="msg msg-solace">
                    <div className="msg-label"><Logo />Solace</div>
                    <div className="thinking">
                      <span className="typing-dots" aria-hidden="true"><i /><i /><i /></span>
                      Solace is thinking…
                    </div>
                  </div>
                )}
              </div>
            )}
            {replyError?.id === activeId && <p className="notice error" role="alert">{replyError.text}</p>}
            {replies.length > 0 && (
              <div className="chat-follow-ups" aria-label="Suggested replies" role="group">
                <p>Suggested replies</p>
                {replies.map((text) => <button key={text} className="btn btn-outline btn-small" onClick={() => {
                  setMessage(text);
                  composerInput.current?.focus();
                }}>{text}</button>)}
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        </div>

        <div className="composer-wrap">
          <form className="composer" onSubmit={(event) => {
            event.preventDefault();
            sendMessage(message);
          }}>
            <input ref={composerInput} type="text" placeholder="Share what’s on your mind…" aria-label="Your message"
              value={message} onChange={(event) => setMessage(event.target.value)} maxLength={1000} />
            <button type="submit" className="send-button" disabled={loading || clearing || !message.trim()}>
              <span>Send</span><Icon name="up" size={18} />
            </button>
          </form>
          <p className="disclaimer">
            Solace is not a doctor or therapist. If you’re in immediate danger, contact your local emergency service.
          </p>
        </div>
      </section>
    </main>
  );
}
