import { useId, useState } from "react";
import Icon from "./Icon.jsx";
import { promptForMood } from "../journal.js";
import { FACTORS, MOODS, dayKey } from "../mood.js";

const mouths = {
  "very-low": "M9 22q7-8 14 0",
  low: "M10 22q6-5 12 0",
  okay: "M11 21h10",
  good: "M10 19q6 8 12 0",
  great: "M9 18h14q-2 8-7 8t-7-8Z",
};

export function MoodFace({ mood, size = 30 }) {
  return (
    <svg className={`mood-face mood-${mood}`} width={size} height={size} viewBox="0 0 32 32"
      fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true">
      <circle cx="16" cy="16" r="14" fill="var(--mood-tint)" />
      {mood === "great" ? <path d="M8 13q2-4 4 0m8 0q2-4 4 0" /> : <path d="M11 13h.12m9.76 0H21" strokeWidth="2.8" />}
      <path d={mouths[mood]} />
    </svg>
  );
}

export function MoodLoadState({ status, retry }) {
  if (status === "loading") return <p role="status">Loading your mood entries…</p>;
  return <p role="alert">Mood entries are temporarily unavailable. <button className="text-link" onClick={retry}>Try again</button></p>;
}

export function MoodForm({ entry, day, busy, change, onSaved, onCancel }) {
  const [mood, setMood] = useState(entry?.mood ?? "");
  const [factors, setFactors] = useState(entry?.factors ?? []);
  const [note, setNote] = useState(entry?.note ?? "");
  const [error, setError] = useState("");
  const id = useId();

  async function submit(event) {
    event.preventDefault();
    if (!mood || busy) return;
    setError("");
    try {
      const saved = await change(entry ? "PATCH" : "POST", day, { mood, factors, note });
      onSaved(saved);
    } catch (problem) {
      setError(problem.message);
    }
  }

  return (
    <form className="mood-form" onSubmit={submit}>
      <fieldset className="mood-picker" disabled={busy}>
        <legend className="visually-hidden">Select how you feel</legend>
        {MOODS.map(({ id: value, label }) => (
          <label className={`mood-choice mood-${value}`} key={value}>
            <input className="visually-hidden" type="radio" name={id} value={value}
              checked={mood === value} onChange={() => setMood(value)} />
            <span className="mood-choice-inner"><MoodFace mood={value} /><span>{label}</span></span>
          </label>
        ))}
      </fieldset>
      <details className="mood-extras" open={entry ? true : undefined}>
        <summary>Contributing factors and note <span>Optional</span></summary>
        <fieldset className="factor-picker" disabled={busy}>
          <legend>What influenced your mood?</legend>
          {Object.entries(FACTORS).map(([value, label]) => (
            <label key={value} className="factor-choice">
              <input className="visually-hidden" type="checkbox" checked={factors.includes(value)}
                onChange={(event) => setFactors((current) => event.target.checked
                  ? [...current, value] : current.filter((factor) => factor !== value))} />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
        <label className="mood-note-label" htmlFor={`${id}-note`}>How are you feeling?</label>
        <textarea id={`${id}-note`} rows={3} maxLength={500} disabled={busy}
          value={note} onChange={(event) => setNote(event.target.value)} placeholder="Add a few words about your day…" />
      </details>
      {error && <p className="notice error" role="alert">{error}</p>}
      <div className="mood-actions">
        <button className="btn btn-primary btn-small" disabled={!mood || busy} type="submit">
          {busy ? "Saving…" : entry ? "Save changes" : "Save check-in"}
        </button>
        {onCancel && <button type="button" className="btn btn-outline btn-small" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

export function MoodCheckIn({ data, onTalk, onHistory, onWrite }) {
  const [editingDay, setEditingDay] = useState(null);
  const [savedDay, setSavedDay] = useState(null);
  const today = dayKey();
  const entry = data.entries.find(({ day }) => day === today);
  const mood = MOODS.find(({ id }) => id === entry?.mood);

  return (
    <section className="wellness-card daily-mood">
      <div className="mood-card-heading">
        <span className="card-icon"><Icon name="mood" /></span>
        <div><p className="eyebrow">Daily check-in</p><h2>How are you feeling today?</h2></div>
      </div>
      {data.status !== "ready" ? <MoodLoadState {...data} /> : !entry || editingDay === today ? (
        <MoodForm key={entry ? `edit-${today}` : today} entry={entry} day={today} busy={data.busy} change={data.change}
          onSaved={() => { setEditingDay(null); setSavedDay(today); }}
          onCancel={entry ? () => setEditingDay(null) : undefined} />
      ) : (
        <>
          <div className={`mood-recorded mood-${entry.mood}`}>
            <MoodFace mood={entry.mood} size={34} />
            <div><strong>{mood.label}</strong><p role="status">{savedDay === today ? "Your check-in was saved." : "You’ve checked in today."}</p></div>
            <button className="btn btn-outline btn-small" onClick={() => setEditingDay(today)}>Edit today’s mood</button>
          </div>
          <MoodNextSteps entry={entry} onTalk={onTalk} onWrite={onWrite} />
        </>
      )}
      {onHistory && <button className="card-action" onClick={onHistory}>View Mood Tracker<Icon name="arrow" size={17} /></button>}
    </section>
  );
}

function MoodNextSteps({ entry, onTalk, onWrite }) {
  const [action, setAction] = useState("");
  const [share, setShare] = useState(false);
  const mood = MOODS.find(({ id }) => id === entry.mood);
  const low = mood.value <= 2;
  return (
    <div className="mood-next">
      <p>{low ? "A short pause or a conversation might feel helpful right now." : "Take a moment to reflect on what shaped your day."}</p>
      <div className="mood-actions">
        <button className="btn btn-outline btn-small" aria-expanded={action === "talk"} onClick={() => {
          setShare(false);
          setAction(action === "talk" ? "" : "talk");
        }}>Talk to Solace</button>
        <button className="btn btn-outline btn-small" aria-expanded={action === "journal"}
          onClick={() => setAction(action === "journal" ? "" : "journal")}>Get a journal prompt</button>
        {low && <button className="btn btn-outline btn-small" aria-expanded={action === "calm"}
          onClick={() => setAction(action === "calm" ? "" : "calm")}>Try a calming exercise</button>}
      </div>
      {action === "talk" && <div className="mood-next-detail">
        <label><input type="checkbox" checked={share} onChange={(event) => setShare(event.target.checked)} />
          Add my mood label to the chat draft</label>
        <p>You can review the draft before sending. Your note and factors stay in Mood Tracker.</p>
        <button className="card-action" onClick={() => onTalk(share ? `I checked in as ${mood.label.toLowerCase()} today. Can we talk about how I’m feeling?` : "")}>
          Open chat<Icon name="arrow" size={17} />
        </button>
      </div>}
      {action === "journal" && <div className="mood-next-detail">
        <strong>A prompt for your own journal</strong>
          <p>{promptForMood(entry.mood)}</p>
          <button className="card-action" onClick={() => onWrite(entry.mood)}>Write in my journal<Icon name="arrow" size={17} /></button>
      </div>}
      {action === "calm" && <div className="mood-next-detail calming-exercise">
        <span className="breathing-circle" aria-hidden="true" />
        <div><strong>A gentle breathing pause</strong><p>Let your shoulders relax. Breathe in gently, then breathe out slowly. Follow a pace that feels comfortable for a few breaths.</p></div>
      </div>}
    </div>
  );
}
