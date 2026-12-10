import { useEffect, useState } from "react";
import { MemoryToggle, PreferenceStatus } from "../components/MemoryToggle.jsx";

function MemoryEditor({ entry, busy, save, cancel }) {
  const [text, setText] = useState(entry?.text ?? "");
  const [keywords, setKeywords] = useState(entry?.keywords?.join(", ") ?? "");
  const topics = keywords.split(",").map((keyword) => keyword.trim()).filter(Boolean);
  const valid = text.trim() && topics.length >= 1 && topics.length <= 5
    && topics.every((topic) => topic.length >= 2 && topic.length <= 35 && /[\p{L}\p{N}]/u.test(topic));
  return (
    <form className="module-form" onSubmit={(event) => {
      event.preventDefault();
      if (valid && !busy) save(entry?.id, { text, keywords: topics });
    }}>
      <label>What should Solace remember?
        <textarea rows={3} maxLength={300} value={text} required disabled={busy} onChange={(event) => setText(event.target.value)}
          placeholder="For example, short study breaks help me recharge." />
      </label>
      <label>Matching words or phrases
        <input value={keywords} maxLength={180} required disabled={busy} onChange={(event) => setKeywords(event.target.value)}
          placeholder="For example, studying, study break" />
      </label>
      <p>Enter one to five words or phrases separated by commas. Solace uses them to match a memory to your message.</p>
      <div className="mood-actions">
        <button className="btn btn-primary btn-small" disabled={!valid || busy} type="submit">{busy ? "Saving…" : "Save for future chats"}</button>
        {entry && <button className="btn btn-outline btn-small" type="button" disabled={busy} onClick={cancel}>Cancel</button>}
      </div>
    </form>
  );
}

export default function MemoryPage({ request, preferences }) {
  const [entries, setEntries] = useState(null);
  const [editor, setEditor] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [formVersion, setFormVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const data = await request("/memories", { signal: controller.signal });
        if (!controller.signal.aborted) setEntries(data);
      } catch (problem) {
        if (!controller.signal.aborted) setLoadError(problem.message);
      }
    }
    load();
    return () => controller.abort();
  }, [request, attempt]);

  async function save(id, body) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const saved = await request(id ? `/memories/${id}` : "/memories", { method: id ? "PUT" : "POST", body });
      setEntries((current) => id ? current.map((entry) => entry.id === id ? saved : entry) : [...current, saved]);
      setEditor(null);
      setFormVersion((current) => current + 1);
      setNotice("Memory saved.");
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await request(`/memories/${id}`, { method: "DELETE" });
      setEntries((current) => current.filter((entry) => entry.id !== id));
      if (editor?.id === id) {
        setEditor(null);
        setFormVersion((current) => current + 1);
      }
      setConfirm(null);
      setNotice("Memory deleted.");
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="wellness-page">
      <header className="module-heading"><h1 className="workspace-title">AI Memory</h1>
        <p>Choose what Solace can remember for future chats.</p></header>
      <div className="module-grid">
        <section className="wellness-card">
          <h2>Memory controls</h2>
          <p>Memory starts off. Solace only saves what you enter here. Turning it off keeps your saved memories and stops adding them to new requests. Past conversations may still contain details you discussed.</p>
          <MemoryToggle preferences={preferences} />
          <PreferenceStatus preferences={preferences} />
        </section>
        <section className="wellness-card">
          <h2 id="memory-editor-heading" tabIndex={-1}>{editor ? "Edit memory" : "Save a memory"}</h2>
          <p>Save preferences or routines you’re comfortable sharing with Groq. Leave out passwords, private identifiers, and sensitive details.</p>
          <MemoryEditor key={formVersion} entry={editor} busy={busy || !entries}
            save={save} cancel={() => { setEditor(null); setFormVersion((current) => current + 1); }} />
        </section>
        <section className="wellness-card module-full">
          <h2>Saved memories</h2>
          {error && <p className="notice error" role="alert">{error}</p>}
          {notice && <p role="status">{notice}</p>}
          {loadError ? <p role="alert">{loadError} <button className="text-link" onClick={() => {
            setLoadError(""); setAttempt((current) => current + 1);
          }}>Try again</button></p> : !entries ? <p role="status">Loading memories…</p> : !entries.length
            ? <p>No memories saved yet. Add something you want Solace to remember.</p> : (
              <ul className="memory-list">{entries.map((entry) => <li key={entry.id}>
                <p className="memory-text">{entry.text}</p>
                <small>Matches {entry.keywords.join(", ")}</small>
                <div className="mood-actions">
                  <button className="btn btn-outline btn-small" disabled={busy} onClick={() => {
                    setEditor(entry); setConfirm(null); setError(""); setFormVersion((current) => current + 1);
                    document.getElementById("memory-editor-heading")?.focus();
                  }}>Edit memory</button>
                  <button className="btn btn-outline btn-small mood-danger" disabled={busy}
                    onClick={() => setConfirm(confirm === entry.id ? null : entry.id)}>Delete memory</button>
                </div>
                {confirm === entry.id && <div className="mood-actions">
                  <button className="btn btn-outline btn-small mood-danger" disabled={busy} onClick={() => remove(entry.id)}>Confirm deletion</button>
                  <button className="btn btn-outline btn-small" disabled={busy} onClick={() => setConfirm(null)}>Cancel</button>
                </div>}
              </li>)}</ul>
            )}
        </section>
      </div>
    </main>
  );
}
