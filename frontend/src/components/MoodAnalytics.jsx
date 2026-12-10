import { useId, useState } from "react";
import Icon from "./Icon.jsx";
import { MoodFace, MoodLoadState } from "./MoodCheckIn.jsx";
import { MOODS, dayLabel, lastSevenDays, summarize } from "../mood.js";

export function MoodTrend({ entries, days }) {
  const points = days.map((day) => {
    const entry = entries.find((item) => item.day === day);
    return { day, mood: MOODS.find(({ id }) => id === entry?.mood) };
  });
  if (!points.some(({ mood }) => mood)) {
    return <div className="empty-chart"><Icon name="insights" size={26} /><p>Your check-ins will appear here as you record them.</p></div>;
  }
  return (
    <>
      <ul className="mood-trend" aria-label="Mood trend by day" style={{ "--period-days": days.length }}>
        {points.map(({ day, mood }, index) => (
          <li key={day} title={`${dayLabel(day)} · ${mood?.label ?? "No check-in"}`} className={mood ? `mood-${mood.id}` : ""}>
            <span className="visually-hidden">{dayLabel(day)} · {mood?.label ?? "No check-in"}</span>
            <span className="mood-plot" aria-hidden="true">
              {mood && <i style={{ "--score": mood.value }} />}
            </span>
            <span className="trend-day" aria-hidden="true">
              {days.length < 8 ? dayLabel(day, { weekday: "short" }) : (index % 5 === 0 || index === days.length - 1) ? Number(day.slice(-2)) : ""}
            </span>
          </li>
        ))}
      </ul>
      <ul className="trend-legend" aria-label="Mood scale">
        {MOODS.map(({ id, label }) => <li key={id}><MoodFace mood={id} size={16} />{label}</li>)}
      </ul>
    </>
  );
}

export function WeeklyMoodCard({ data, today }) {
  return (
    <section className="wellness-card weekly-card">
      <span className="card-icon"><Icon name="insights" /></span>
      <h2>Weekly mood overview</h2>
      {data.status === "ready" ? <MoodTrend entries={data.entries} days={lastSevenDays(today)} />
        : <MoodLoadState {...data} />}
    </section>
  );
}

export function MoodAnalytics({ entries, today, monthDays }) {
  const [period, setPeriod] = useState("week");
  const id = useId();
  const days = period === "week" ? lastSevenDays(today) : monthDays;
  const daySet = new Set(days);
  const filtered = entries.filter(({ day }) => daySet.has(day));
  const { moods, topMoods, topFactors } = summarize(filtered);

  return (
    <section className="wellness-card mood-analytics" aria-labelledby={id}>
      <div className="mood-card-heading">
        <span className="card-icon"><Icon name="insights" /></span>
        <div><p className="eyebrow">Your patterns</p><h2 id={id}>Mood analytics</h2></div>
      </div>
      <div className="analytics-toolbar">
        <label>Show <select value={period} onChange={(event) => setPeriod(event.target.value)}>
          <option value="week">Last 7 days</option><option value="month">Calendar month</option>
        </select></label>
        <p>{period === "week" ? `${dayLabel(days[0], { month: "short", day: "numeric" })} – ${dayLabel(today, { month: "short", day: "numeric" })}`
          : dayLabel(days[0], { month: "long", year: "numeric" })}</p>
      </div>
      <div className="analytics-grid">
        <div className="analytics-panel">
          <h3>{period === "week" ? "Weekly mood trend" : "Monthly mood trend"}</h3>
          <MoodTrend entries={entries} days={days} />
        </div>
        <div className="analytics-panel">
          <h3>{period === "month" ? "Monthly mood distribution" : "Weekly mood distribution"}</h3>
          {filtered.length ? <ul className="mood-distribution">
            {moods.map(({ id, label, count }) => (
              <li key={id} className={`mood-${id}`}>
                <span>{label}</span><span className="distribution-track" aria-hidden="true"><i style={{ width: `${count / filtered.length * 100}%` }} /></span>
                <strong>{count}</strong>
              </li>
            ))}
          </ul> : <div className="empty-chart"><Icon name="mood" size={25} /><p>No moods recorded for this period.</p></div>}
        </div>
      </div>
      <dl className="mood-statistics">
        <div><dt>Total check-ins</dt><dd>{entries.length} <small>all time · {filtered.length} in this period</small></dd></div>
        <div><dt>Most recorded mood</dt><dd>{topMoods.length ? topMoods.map(({ label }) => label).join(", ") : "No check-ins yet"}</dd></div>
        <div><dt>Most selected factors</dt><dd>{topFactors.length ? topFactors.map(({ label }) => label).join(", ") : "No factors recorded"}</dd></div>
      </dl>
      <p className="mood-privacy">These summaries reflect the moods you record and don’t provide a medical assessment.</p>
    </section>
  );
}
