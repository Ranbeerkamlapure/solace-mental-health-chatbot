import { useEffect, useId, useRef, useState } from "react";
import Icon from "../components/Icon.jsx";
import { MoodFace } from "../components/MoodCheckIn.jsx";
import { MOODS, dayKey, dayLabel } from "../mood.js";
import { JOURNAL_CATEGORIES, JOURNAL_PROMPTS } from "../journal.js";

function MoodTag({ mood }) {
  if (!mood) return null;
  return <span className={`journal-tag mood-${mood}`}><MoodFace mood={mood} size={18} />
    {MOODS.find(({ id }) => id === mood).label}</span>;
}

function Options({ items }) {
  return Object.entries(items).map(([key, label]) => <option key={key} value={key}>{label}</option>);
}

const moodLabels = Object.fromEntries(MOODS.map(({ id, label }) => [id, label]));

function JournalEditor({ entry, mood, prompt, save, onSaved, onCancel, loadingHistory }) {
  const [title, setTitle] = useState(entry?.title ?? "");
  const [day, setDay] = useState(entry?.day ?? dayKey);
  const [moodTag, setMoodTag] = useState(entry?.mood ?? mood ?? "");
  const [category, setCategory] = useState(entry?.category ?? "");
  const [text, setText] = useState(entry?.text ?? "");
  const [guide, setGuide] = useState(prompt ?? "");
  const [promptIndex, setPromptIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const submitted = useRef(false);
  const formId = useId();

  async function submit(event) {
    event.preventDefault();
    if (submitted.current || loadingHistory || !title.trim() || !text.trim()) return;
    submitted.current = true;
    setSaving(true);
    setError("");
    try {
      onSaved(await save(entry?.id, { title, day, mood: moodTag || null, category: category || null, text }));
    } catch (problem) {
      setError(problem.message);
    } finally {
      submitted.current = false;
      setSaving(false);
    }
  }

  return (
    <section className="wellness-card journal-editor" aria-labelledby={`${formId}-heading`}>
      <h2 id={`${formId}-heading`}>{entry ? "Edit entry" : "New journal entry"}</h2>
      <div className="journal-prompt">
        <Icon name="spark" size={20} />
        <div>
          <h3>Need a place to start?</h3>
          {guide && <p>{guide}</p>}
          <button className="text-link" onClick={() => {
            setGuide(JOURNAL_PROMPTS[promptIndex]);
            setPromptIndex((promptIndex + 1) % JOURNAL_PROMPTS.length);
          }}>{guide ? "Try another prompt" : "Show a writing prompt"}</button>
        </div>
      </div>
      <form onSubmit={submit} className="journal-form">
        <label>Title<input name="title" value={title} maxLength={100} required disabled={saving}
          onChange={(event) => setTitle(event.target.value)} /></label>
        <div className="journal-fields">
          <label>Date<input name="day" type="date" min="0001-01-01" max="9999-12-31" value={day} required disabled={saving}
            onChange={(event) => setDay(event.target.value)} /></label>
          <label>Mood tag<select name="mood" value={moodTag} disabled={saving} onChange={(event) => setMoodTag(event.target.value)}>
            <option value="">No mood tag</option><Options items={moodLabels} />
          </select></label>
          <label>Category<select name="category" value={category} disabled={saving} onChange={(event) => setCategory(event.target.value)}>
            <option value="">No category</option><Options items={JOURNAL_CATEGORIES} />
          </select></label>
        </div>
        <label>Entry<textarea name="text" rows={9} maxLength={6000} required disabled={saving}
          value={text} onChange={(event) => setText(event.target.value)} placeholder="Write whatever comes to mind…" /></label>
        <p className="journal-count">{text.length.toLocaleString()} / 6,000</p>
        {error && <p className="notice error" role="alert">{error}</p>}
        <div className="mood-actions">
          <button className="btn btn-primary btn-small" type="submit" disabled={saving || loadingHistory || !title.trim() || !day || !text.trim()}>{saving ? "Saving…" : "Save entry"}</button>
          <button className="btn btn-outline btn-small" type="button" disabled={saving} onClick={onCancel}>Cancel</button>
        </div>
      </form>
    </section>
  );
}

function JournalReflection({ entry, request }) {
  const [expanded, setExpanded] = useState(false);
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [reflection, setReflection] = useState("");
  const [error, setError] = useState("");
  const pending = useRef(null);

  useEffect(() => () => pending.current?.abort(), []);

  async function requestReflection(event) {
    event.preventDefault();
    if (!consent || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    setConsent(false);
    setReflection("");
    setError("");
    try {
      const data = await request(`/${entry.id}/reflection`, {
        method: "POST", data: { consent: true, revision: entry.revision }, signal: controller.signal,
      });
      if (!controller.signal.aborted) setReflection(data.reflection);
    } catch (problem) {
      if (!controller.signal.aborted) setError(problem.message);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
      pending.current = null;
    }
  }

  return (
    <div className="journal-reflection">
      <button className="btn btn-outline btn-small" aria-expanded={expanded} disabled={loading}
        onClick={() => { setExpanded(!expanded); setConsent(false); }}>
        <Icon name="spark" size={17} /> AI reflection
      </button>
      {expanded && (
        <form onSubmit={requestReflection}>
          <p>For this request, Solace can send the text of this saved entry to Groq to generate a reflection. Your title, mood tag, category, and account details stay in Solace.</p>
          <label className="journal-consent"><input type="checkbox" checked={consent} disabled={loading}
            onChange={(event) => setConsent(event.target.checked)} /> Allow Groq to process this entry’s text</label>
          <button className="btn btn-primary btn-small" type="submit" disabled={!consent || loading}>
            {loading ? "Requesting reflection…" : "Request reflection"}
          </button>
        </form>
      )}
      {loading && <p role="status">Preparing your reflection…</p>}
      {error && <p className="notice error" role="alert">{error}</p>}
      {reflection && <div className="journal-reflection-result" role="status"><h3>Solace’s reflection</h3>
        <p>{reflection}</p><p>A reflection for personal use. It cannot assess your mental health.</p></div>}
    </div>
  );
}

function JournalDetail({ entry, request, remove, onDelete, onEdit }) {
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function deleteEntry() {
    if (deleting) return;
    setDeleting(true);
    setError("");
    try {
      await remove(entry.id);
      onDelete();
    } catch (problem) {
      setError(problem.message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <article className="wellness-card journal-detail">
      <p className="eyebrow journal-date">{dayLabel(entry.day)}</p>
      <h2>{entry.title}</h2>
      <div className="journal-tags"><MoodTag mood={entry.mood} />
        {entry.category && <span className="journal-tag">{JOURNAL_CATEGORIES[entry.category]}</span>}</div>
      <p className="journal-entry-text">{entry.text}</p>
      <div className="mood-actions">
        <button className="btn btn-outline btn-small" onClick={onEdit} disabled={deleting}>Edit entry</button>
        <button className="btn btn-outline btn-small mood-danger" aria-expanded={confirm} disabled={deleting}
          onClick={() => { setConfirm(!confirm); setError(""); }}>Delete entry</button>
      </div>
      {confirm && <div className="journal-confirm">
        <p>Delete this entry permanently?</p>
        <div className="mood-actions">
          <button className="btn btn-outline btn-small mood-danger" disabled={deleting} onClick={deleteEntry}>{deleting ? "Deleting…" : "Confirm deletion"}</button>
          <button className="btn btn-outline btn-small" disabled={deleting} onClick={() => setConfirm(false)}>Cancel</button>
        </div>
      </div>}
      {error && <p className="notice error" role="alert">{error}</p>}
      <JournalReflection key={entry.revision} entry={entry} request={request} />
    </article>
  );
}

function JournalHistory({ journal, selected, open, editing }) {
  const { entries, request, status, reload } = journal;
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [date, setDate] = useState("");
  const [mood, setMood] = useState("");
  const [category, setCategory] = useState("");

  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    async function find() {
      try {
        const matches = await request("/search", { method: "POST", data: { query }, signal: controller.signal });
        if (!controller.signal.aborted) setResult({ query, entries, matches });
      } catch (problem) {
        if (!controller.signal.aborted) setResult({ query, entries, error: problem.message });
      }
    }
    find();
    return () => controller.abort();
  }, [query, entries, request, attempt]);

  const current = result?.query === query && result.entries === entries ? result : null;
  const visible = (query ? current?.matches ?? [] : entries)
    .filter((entry) => (!date || entry.day === date) && (!mood || entry.mood === mood)
      && (!category || entry.category === category))
    .sort((a, b) => b.day.localeCompare(a.day) || b.updated_at.localeCompare(a.updated_at));

  return (
    <section className="wellness-card journal-history">
      <h2>Your entries</h2>
      {status === "error" ? <p role="alert">Couldn’t load your journal. <button className="text-link" onClick={reload}>Try again</button></p> : (
        <>
          <form className="journal-search" onSubmit={(event) => {
            event.preventDefault();
            setResult(null);
            setQuery(search.trim());
            setAttempt((value) => value + 1);
          }}>
            <label><span className="visually-hidden">Search journal</span><input type="search" value={search} maxLength={100}
              placeholder="Search titles and entries" onChange={(event) => {
                setSearch(event.target.value);
                if (!event.target.value.trim()) setQuery("");
              }} /></label>
            <button className="btn btn-outline btn-small" type="submit">Search</button>
          </form>
          <div className="journal-fields journal-filters">
            <label>Date<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
            <label>Mood<select value={mood} onChange={(event) => setMood(event.target.value)}>
              <option value="">All moods</option><Options items={moodLabels} />
            </select></label>
            <label>Category<select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">All categories</option><Options items={JOURNAL_CATEGORIES} />
            </select></label>
          </div>
          {query || date || mood || category ? <button className="text-link journal-clear" onClick={() => {
            setSearch(""); setQuery(""); setDate(""); setMood(""); setCategory("");
          }}>Clear filters</button> : null}
          {status === "loading" || (query && !current) ? <p role="status">Loading entries…</p>
            : current?.error ? <p role="alert">{current.error} <button className="text-link" onClick={() => {
              setResult(null); setAttempt((value) => value + 1);
            }}>Try again</button></p>
              : visible.length ? <ul className="journal-list">{visible.map((entry) => (
                <li key={entry.id}><button disabled={editing} aria-current={selected === entry.id ? "true" : undefined} onClick={() => open(entry.id)}>
                  <span className="journal-list-date">{dayLabel(entry.day, { dateStyle: "medium" })}</span>
                  <strong>{entry.title}</strong>
                  <span className="journal-tags"><MoodTag mood={entry.mood} />
                    {entry.category && <span className="journal-tag">{JOURNAL_CATEGORIES[entry.category]}</span>}</span>
                </button></li>
              ))}</ul> : <div className="empty-chart"><Icon name="journal" />
                <p>{query || date || mood || category ? "No entries match these filters." : "Your saved entries will appear here."}</p></div>}
        </>
      )}
    </section>
  );
}

export default function JournalPage({ journal, launch, todayMood }) {
  const [selected, setSelected] = useState(launch?.id ?? "");
  const [editing, setEditing] = useState(Boolean(launch?.create));
  const [entry, setEntry] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState("");
  const editorArea = useRef(null);
  const { request } = journal;

  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    async function load() {
      try {
        const result = await request(`/${selected}`, { signal: controller.signal });
        if (!controller.signal.aborted) setEntry(result);
      } catch (problem) {
        if (!controller.signal.aborted) setLoadError(problem.message);
      }
    }
    load();
    return () => controller.abort();
  }, [selected, request, attempt]);

  const opened = entry?.id === selected ? entry : null;

  function open(id) {
    setSelected(id);
    setEditing(false);
    setEntry(null);
    setNotice("");
    setLoadError("");
    setAttempt((value) => value + 1);
  }

  function saved(result) {
    setSelected(result.id);
    setEntry(result);
    setEditing(false);
    setNotice("Journal entry saved.");
  }

  function showEntry(id) {
    open(id);
    editorArea.current?.focus();
    editorArea.current?.scrollIntoView({ block: "start" });
  }

  return (
    <main className="wellness-page journal-page">
      <header className="journal-heading">
        <div><h1 className="workspace-title">Personal Journal</h1>
          <p>A private space to write, reflect, and revisit what matters.</p></div>
        <button className="btn btn-primary btn-small" disabled={editing} onClick={() => { open(""); setEditing(true); }}>
          <Icon name="plus" size={18} /> New entry
        </button>
      </header>
      {notice && <p className="notice info" role="status">{notice}</p>}
      <div className="journal-layout">
        <div className="journal-main" ref={editorArea} tabIndex={-1} aria-label="Journal entry">
          {editing ? <JournalEditor key={opened?.id ?? "new"} entry={opened} mood={launch?.mood ?? todayMood}
            prompt={launch?.prompt} save={journal.save} onSaved={saved} onCancel={() => setEditing(false)}
            loadingHistory={journal.status === "loading"} />
            : opened ? <JournalDetail entry={opened} request={request} remove={journal.remove}
              onEdit={() => setEditing(true)} onDelete={() => { open(""); setNotice("Journal entry deleted."); }} />
              : selected ? <div className="wellness-card">
                {loadError ? <p role="alert">{loadError} <button className="text-link" onClick={() => open(selected)}>Try again</button></p>
                  : <p role="status">Loading entry…</p>}
              </div> : <div className="wellness-card workspace-empty journal-empty">
                <span className="card-icon"><Icon name="journal" /></span>
                <h2>{journal.entries.length ? "Revisit a reflection" : "Start with a few words"}</h2>
                <p>{journal.entries.length ? "Select an entry from your history to read it here." : "Create your first entry. Writing prompts are available when you need a starting point."}</p>
              </div>}
        </div>
        <JournalHistory journal={journal} selected={selected} open={showEntry} editing={editing} />
      </div>
    </main>
  );
}
