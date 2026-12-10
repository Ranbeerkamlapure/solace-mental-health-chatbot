import { useState } from "react";
import { MemoryToggle, PreferenceStatus } from "../components/MemoryToggle.jsx";
import { AccountProfile } from "./Profile.jsx";

function ReplyPreferences({ preferences }) {
  const [style, setStyle] = useState(preferences.value.style);
  const [language, setLanguage] = useState(preferences.value.language);
  const changed = style !== preferences.value.style || language !== preferences.value.language;
  return (
    <form className="module-form" onSubmit={(event) => {
      event.preventDefault();
      if (changed) preferences.save({ style, language });
    }}>
      <label>Response style<select value={style} disabled={preferences.busy} onChange={(event) => setStyle(event.target.value)}>
        <option value="balanced">Balanced</option><option value="brief">Brief</option><option value="reflective">Reflective</option>
      </select></label>
      <label>Reply language<select value={language} disabled={preferences.busy} onChange={(event) => setLanguage(event.target.value)}>
        <option value="auto">Automatic</option><option value="en">English</option><option value="hi">Hindi</option><option value="mr">Marathi</option>
      </select></label>
      <div className="mood-actions">
        <button className="btn btn-primary btn-small" type="submit" disabled={!changed || preferences.busy}>Save reply preferences</button>
      </div>
    </form>
  );
}

export default function SettingsPage({
  account, themeChoice, setThemeChoice, preferences, navigate, clearHistory, blocked, clearing, signOut,
}) {
  const [confirm, setConfirm] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function clear() {
    if (blocked) return;
    setError("");
    setStatus("");
    try {
      await clearHistory();
      setConfirm(false);
      setStatus("Chat history cleared.");
    } catch (problem) {
      setError(problem.message);
    }
  }

  return (
    <main className="wellness-page settings-page">
      <header className="module-heading"><h1 className="workspace-title">Settings</h1>
        <p>Manage your profile, appearance, chat preferences, and data.</p></header>
      <div className="module-grid">
        <div className="wellness-card settings-profile">
          <h2>Profile</h2>
          <AccountProfile {...account} />
        </div>
        <section className="wellness-card">
          <h2>Appearance</h2>
          <p>Your choice is saved in this browser.</p>
          <div className="module-form">
            <label>Theme<select value={themeChoice} onChange={(event) => setThemeChoice(event.target.value)}>
              <option value="light">Light</option><option value="dark">Dark</option><option value="system">System</option>
            </select></label>
          </div>
        </section>
        <section className="wellness-card">
          <h2>AI Companion</h2>
          <p>Apply these preferences to new generated chat replies. Emergency guidance stays available in its standard wording.</p>
          {preferences.value && <ReplyPreferences key={`${preferences.value.style}-${preferences.value.language}`} preferences={preferences} />}
          <PreferenceStatus preferences={preferences} />
        </section>
        <section className="wellness-card">
          <h2>Memory and privacy</h2>
          <MemoryToggle preferences={preferences} />
          <p>Manage saved data in its own section. Journal text is shared with Groq only when you approve a reflection.</p>
          <div className="mood-actions">
            <button className="btn btn-outline btn-small" onClick={() => navigate("memory")}>Manage memories</button>
            <button className="btn btn-outline btn-small" onClick={() => navigate("mood")}>Manage moods</button>
            <button className="btn btn-outline btn-small" onClick={() => navigate("journal")}>Manage journal</button>
          </div>
        </section>
        <section className="wellness-card">
          <h2>Chat history</h2>
          <p>This permanently deletes all saved conversations and their reply feedback.</p>
          <div className="mood-actions">
            <button className="btn btn-outline btn-small mood-danger" disabled={blocked} aria-expanded={confirm}
              onClick={() => { setConfirm(!confirm); setStatus(""); setError(""); }}>Clear chat history</button>
          </div>
          {confirm && <div className="journal-confirm">
            <p>Delete all your saved conversations? You can’t undo this.</p>
            <div className="mood-actions">
              <button className="btn btn-outline btn-small mood-danger" disabled={blocked} onClick={clear}>{clearing ? "Clearing…" : "Confirm clear history"}</button>
              <button className="btn btn-outline btn-small" disabled={clearing} onClick={() => setConfirm(false)}>Cancel</button>
            </div>
          </div>}
          {blocked && !clearing && <p role="status">Wait for chat activity to finish before clearing history.</p>}
          {status && <p role="status">{status}</p>}
          {error && <p className="notice error" role="alert">{error}</p>}
        </section>
        <section className="wellness-card">
          <h2>Session</h2>
          <p>Sign out of Solace on this device.</p>
          <div className="mood-actions"><button className="btn btn-outline btn-small" onClick={signOut}>Log out</button></div>
        </section>
      </div>
    </main>
  );
}
