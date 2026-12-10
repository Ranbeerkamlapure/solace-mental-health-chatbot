export function PreferenceStatus({ preferences }) {
  if (preferences.loadError) return <p role="alert">{preferences.loadError} <button className="text-link" onClick={preferences.retry}>Try again</button></p>;
  if (!preferences.value) return <p role="status">Loading your preferences…</p>;
  return (
    <>
      {preferences.saveError && <p className="notice error" role="alert">{preferences.saveError}</p>}
      {preferences.notice && <p role="status">{preferences.notice}</p>}
    </>
  );
}

export function MemoryToggle({ preferences }) {
  const { value, busy, save } = preferences;
  return value && (
    <label className="workspace-checkbox">
      <input type="checkbox" checked={value.memory_enabled} disabled={busy}
        onChange={(event) => save({ memory_enabled: event.target.checked })} />
      <span><strong>Use AI Memory</strong><small>Share matching saved memories with Groq when you send a chat message.</small></span>
    </label>
  );
}
