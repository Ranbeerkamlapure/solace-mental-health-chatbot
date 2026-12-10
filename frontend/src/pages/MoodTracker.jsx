import { useState } from "react";
import Icon from "../components/Icon.jsx";
import { MoodCheckIn, MoodFace, MoodForm, MoodLoadState } from "../components/MoodCheckIn.jsx";
import { MoodAnalytics } from "../components/MoodAnalytics.jsx";
import { FACTORS, MOODS, dayDate, dayKey, dayLabel } from "../mood.js";

function monthStart(date, offset = 0) {
  return dayKey(new Date(date.getFullYear(), date.getMonth() + offset, 1, 12));
}

function CalendarDetails({ entry, data, onDeleted }) {
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  async function remove() {
    setError("");
    try {
      await data.change("DELETE", entry.day);
      onDeleted();
    } catch (problem) {
      setError(problem.message);
    }
  }

  return (
    <section className="mood-detail" aria-label="Selected mood entry">
      <div className={`mood-detail-heading mood-${entry.mood}`}>
        <MoodFace mood={entry.mood} size={34} />
        <div><h3>{dayLabel(entry.day)}</h3><p>{MOODS.find(({ id }) => id === entry.mood).label} · Saved at {new Date(entry.recorded_at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</p></div>
      </div>
      {editing ? <MoodForm key={entry.day} entry={entry} day={entry.day} busy={data.busy} change={data.change}
        onSaved={() => { setEditing(false); setStatus("Mood entry updated."); }}
        onCancel={() => setEditing(false)} /> : (
        <>
          {entry.factors.length > 0 && <ul className="mood-factor-list" aria-label="Contributing factors">{entry.factors.map((factor) => <li key={factor}>{FACTORS[factor]}</li>)}</ul>}
          {entry.note && <p className="recorded-mood-note">{entry.note}</p>}
          <div className="mood-actions">
            <button className="btn btn-outline btn-small" disabled={data.busy} onClick={() => {
              setEditing(true);
              setConfirm(false);
              setStatus("");
            }}>Edit entry</button>
            <button className="btn btn-outline btn-small mood-danger" disabled={data.busy} aria-expanded={confirm}
              onClick={() => { setConfirm(!confirm); setError(""); }}>Delete entry</button>
          </div>
          {confirm && <div className="mood-next-detail">
            <p>Delete this check-in and its note?</p>
            <div className="mood-actions">
              <button className="btn btn-outline btn-small mood-danger" disabled={data.busy} onClick={remove}>{data.busy ? "Deleting…" : "Confirm deletion"}</button>
              <button className="btn btn-outline btn-small" disabled={data.busy} onClick={() => setConfirm(false)}>Cancel</button>
            </div>
          </div>}
          {status && <p role="status">{status}</p>}
          {error && <p className="notice error" role="alert">{error}</p>}
        </>
      )}
    </section>
  );
}

export default function MoodTracker({ data, onTalk, onWrite }) {
  const today = dayKey();
  const [month, setMonth] = useState(() => monthStart(dayDate(today)));
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState("");
  const first = dayDate(month);
  const offset = (first.getDay() + 6) % 7;
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const days = Array.from({ length: count }, (_, index) => `${month.slice(0, 7)}-${String(index + 1).padStart(2, "0")}`);
  const byDay = new Map(data.entries.map((entry) => [entry.day, entry]));
  const selectedEntry = byDay.get(selected);
  const monthTitle = dayLabel(month, { month: "long", year: "numeric" });

  function moveMonth(direction) {
    setMonth(monthStart(first, direction));
    setSelected(null);
    setNotice("");
  }

  return (
    <main className="wellness-page mood-page">
      <header className="mood-page-intro">
        <p className="eyebrow">Your emotional wellbeing</p>
        <h1 className="workspace-title">Mood Tracker</h1>
        <p>Notice how you feel today and revisit what shaped your days.</p>
      </header>
      <div className="mood-page-grid">
        <MoodCheckIn data={data} onTalk={onTalk} onWrite={onWrite} />
        <section className="wellness-card mood-calendar" aria-labelledby="mood-calendar-title">
          <div className="mood-card-heading">
            <span className="card-icon"><Icon name="history" /></span>
            <div><p className="eyebrow">Your history</p><h2 id="mood-calendar-title">Mood calendar</h2></div>
          </div>
          <div className="calendar-nav">
            <button className="icon-button previous-month" aria-label="Previous month" onClick={() => moveMonth(-1)}><Icon name="arrow" /></button>
            <h3 aria-live="polite">{monthTitle}</h3>
            <button className="icon-button" aria-label="Next month" disabled={month >= monthStart(dayDate(today))} onClick={() => moveMonth(1)}><Icon name="arrow" /></button>
          </div>
          {data.status === "ready" ? (
            <>
              <div className="calendar-grid" role="group" aria-label={monthTitle}>
                {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((label) => <span className="weekday" key={label} aria-hidden="true">{label}</span>)}
                {Array.from({ length: offset }, (_, index) => <span key={index} aria-hidden="true" />)}
                {days.map((day) => {
                  const entry = byDay.get(day);
                  const date = Number(day.slice(-2));
                  if (!entry) return (
                    <span key={day} className="calendar-day calendar-empty" aria-current={day === today ? "date" : undefined}>
                      <span aria-hidden="true">{date}</span>
                      <span className="visually-hidden">{dayLabel(day)}, no check-in</span>
                    </span>
                  );
                  return (
                    <button key={day} className={`calendar-day mood-${entry.mood}`} aria-pressed={selected === day}
                      aria-current={day === today ? "date" : undefined}
                      aria-label={`${dayLabel(day)}, ${MOODS.find(({ id }) => id === entry.mood).label}`}
                      onClick={() => { setSelected(day); setNotice(""); }}>
                      <span>{date}</span><MoodFace mood={entry.mood} size={20} />
                    </button>
                  );
                })}
              </div>
              <p className="calendar-hint">{days.some((day) => byDay.has(day)) ? "Select a marked date to view its check-in." : "No check-ins for this month yet."}</p>
              {notice && <p role="status">{notice}</p>}
              {selectedEntry && <CalendarDetails key={selected} entry={selectedEntry} data={data}
                onDeleted={() => { setSelected(null); setNotice("Mood entry deleted."); }} />}
            </>
          ) : <MoodLoadState {...data} />}
        </section>
      </div>
      {data.status === "ready" && <MoodAnalytics entries={data.entries} today={today} monthDays={days} />}
    </main>
  );
}
