import Icon from "../components/Icon.jsx";
import { MoodCheckIn } from "../components/MoodCheckIn.jsx";
import { WeeklyMoodCard } from "../components/MoodAnalytics.jsx";
import { dayKey } from "../mood.js";
import StillLife from "../components/StillLife.jsx";

function Shortcut({ icon, title, description, action, onClick }) {
  return (
    <article className={`wellness-card shortcut shortcut-${icon}`}>
      <span className="card-icon"><Icon name={icon} /></span>
      <h2>{title}</h2>
      <p>{description}</p>
      <button className="card-action" onClick={onClick}>{action}<Icon name="arrow" size={17} /></button>
    </article>
  );
}

export function Overview({ username, navigate, conversations, historyStatus, openChat, moods, onTalk, journal, openJournal, onWrite }) {
  const date = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(new Date());
  const recent = [
    ...conversations.filter(({ id }) => !String(id).startsWith("local-")).map(({ id, title, updated_at }) =>
      ({ id, title, updated_at, type: "chat" })),
    ...journal.entries.map((entry) => ({ ...entry, type: "journal" })),
  ].sort((a, b) => (b.updated_at ?? "").localeCompare(a.updated_at ?? "")).slice(0, 4);

  return (
    <main className="wellness-page">
      <section className="wellness-hero" aria-labelledby="welcome-title">
        <StillLife />
        <div className="wellness-hero-copy">
          <p className="eyebrow">{date}</p>
          <h1 id="welcome-title">{username ? `Welcome, ${username}.` : "Welcome to Solace."}</h1>
          <p>Take a moment to arrive. There’s room for whatever today brings.</p>
        </div>
      </section>

      <div className="wellness-grid">
        <MoodCheckIn data={moods} onTalk={onTalk} onWrite={onWrite} onHistory={() => navigate("mood")} />

        <Shortcut icon="chat" title="AI Companion" description="Share what’s on your mind, at your own pace."
          action="Start a conversation" onClick={() => openChat(null)} />
        <Shortcut icon="journal" title="Personal Journal"
          description={journal.entries.length ? `${journal.entries.length} saved ${journal.entries.length === 1 ? "entry" : "entries"}` : "A private space to write and reflect."}
          action="View journal" onClick={() => navigate("journal")} />

        <WeeklyMoodCard data={moods} today={dayKey()} />
        <article className="wellness-card reminder-card">
          <span className="card-icon"><Icon name="sun" /></span>
          <h2>Daily wellness reminder</h2>
          <p>Give yourself one unhurried minute. Let your shoulders soften and notice what’s around you.</p>
        </article>

        <section className="wellness-card activity">
          <h2>Recent activity</h2>
          {recent.length ? (
            <ul>
              {recent.map(({ id, title, type }) => (
                <li key={`${type}-${id}`}><button onClick={() => type === "journal" ? openJournal(id) : openChat(id)}>
                  <Icon name={type} size={18} /><span>{type === "journal" ? "Journal · " : ""}{title}</span><Icon name="arrow" size={17} />
                </button></li>
              ))}
            </ul>
          ) : (
            <p>{historyStatus === "loading" || journal.status === "loading" ? "Loading recent activity…"
              : historyStatus === "error" || journal.status === "error" ? "Recent activity is temporarily unavailable."
                : "Saved journal entries and conversations will appear here."}</p>
          )}
        </section>
      </div>
    </main>
  );
}
