import { MoodAnalytics } from "../components/MoodAnalytics.jsx";
import { MoodLoadState } from "../components/MoodCheckIn.jsx";
import { JOURNAL_CATEGORIES } from "../journal.js";
import { dayDate, dayKey, lastSevenDays } from "../mood.js";

export default function InsightsPage({ moods, journal, navigate, today }) {
  const date = dayDate(today);
  const month = today.slice(0, 7);
  const count = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const monthDays = Array.from({ length: count }, (_, index) =>
    dayKey(new Date(date.getFullYear(), date.getMonth(), index + 1, 12)));
  const week = new Set(lastSevenDays(today));
  const monthlyEntries = journal.entries.filter(({ day }) => day.startsWith(month));
  const categories = Object.entries(JOURNAL_CATEGORIES).map(([key, label]) => ({
    label, count: monthlyEntries.filter(({ category }) => category === key).length,
  })).filter((item) => item.count > 0);

  return (
    <main className="wellness-page">
      <header className="module-heading"><h1 className="workspace-title">Personal Insights</h1>
        <p>Explore patterns from the moods and journal entries you’ve recorded.</p></header>
      {moods.status === "ready" ? <MoodAnalytics entries={moods.entries} today={today} monthDays={monthDays} />
        : <section className="wellness-card"><h2>Mood analytics</h2><MoodLoadState {...moods} /></section>}
      <section className="wellness-card insights-journal">
        <h2>Journal activity</h2>
        {journal.status === "loading" ? <p role="status">Loading journal activity…</p>
          : journal.status === "error" ? <p role="alert">Journal activity is unavailable. <button className="text-link" onClick={journal.reload}>Try again</button></p>
            : journal.entries.length === 0 ? <>
              <div className="empty-chart"><p>Your journal activity will appear after you save an entry.</p></div>
              <button className="card-action" onClick={() => navigate("journal")}>Open Personal Journal</button>
            </> : <>
              <dl className="mood-statistics">
                <div><dt>Last 7 days</dt><dd>{journal.entries.filter(({ day }) => week.has(day)).length}</dd></div>
                <div><dt>This month</dt><dd>{monthlyEntries.length}</dd></div>
                <div><dt>All time</dt><dd>{journal.entries.length}</dd></div>
              </dl>
              <h3>Categories this month</h3>
              {categories.length > 0 ? <ul className="insight-categories">{categories.map(({ label, count }) => (
                <li key={label}>
                  <span>{label}</span><span className="distribution-track" aria-hidden="true">
                    <i style={{ width: `${count / monthlyEntries.length * 100}%` }} />
                  </span><strong>{count}</strong>
                </li>
              ))}</ul> : <p>No journal categories recorded this month.</p>}
            </>}
      </section>
    </main>
  );
}
