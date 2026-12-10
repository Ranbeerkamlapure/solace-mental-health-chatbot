import { useCallback, useEffect, useRef, useState } from "react";
import { API_URL } from "./config.js";

export const MOODS = [
  { id: "very-low", label: "Very low", value: 1 },
  { id: "low", label: "Low", value: 2 },
  { id: "okay", label: "Okay", value: 3 },
  { id: "good", label: "Good", value: 4 },
  { id: "great", label: "Great", value: 5 },
];
export const FACTORS = {
  studies: "Studies", work: "Work", relationships: "Relationships", family: "Family",
  health: "Health", sleep: "Sleep", personal: "Personal issues", other: "Other",
};

export function dayKey(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, "0")).join("-");
}

export function dayDate(day) {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date, 12);
}

export function dayLabel(day, options = { dateStyle: "full" }) {
  return new Intl.DateTimeFormat(undefined, options).format(dayDate(day));
}

export function lastSevenDays(today) {
  const date = dayDate(today);
  return Array.from({ length: 7 }, (_, index) =>
    dayKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - 6 + index, 12)),
  );
}

export function summarize(entries) {
  const moods = MOODS.map((mood) => ({
    ...mood, count: entries.filter((entry) => entry.mood === mood.id).length,
  }));
  const factors = Object.entries(FACTORS).map(([id, label]) => ({
    id, label, count: entries.filter((entry) => entry.factors.includes(id)).length,
  }));
  const leaders = (rows) => {
    const maximum = Math.max(...rows.map(({ count }) => count));
    return rows.filter(({ count }) => count > 0 && count === maximum);
  };
  return { moods, topMoods: leaders(moods), topFactors: leaders(factors) };
}

export function useMoods(token, expireSession) {
  const [entries, setEntries] = useState([]);
  const [status, setStatus] = useState("loading");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const mutation = useRef(false);

  const request = useCallback(async (path, options = {}) => {
    const response = await fetch(`${API_URL}/moods${path}`, {
      ...options, cache: "no-store",
      signal: options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000),
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    });
    if (response.status === 401) expireSession();
    return response;
  }, [token, expireSession]);

  useEffect(() => {
    const controller = new AbortController();
    async function loadEntries() {
      try {
        const response = await request("", { signal: controller.signal });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (controller.signal.aborted) return;
        setEntries(data);
        setStatus("ready");
      } catch {
        if (!controller.signal.aborted) setStatus("error");
      }
    }
    loadEntries();
    return () => controller.abort();
  }, [request, attempt]);

  function retry() {
    if (status === "error") setStatus("loading");
    setAttempt((current) => current + 1);
  }

  async function change(method, day, details) {
    if (mutation.current) throw new Error("Please wait for the current change to finish.");
    mutation.current = true;
    setBusy(true);
    try {
      const path = method === "POST" ? "" : `/${day}`;
      const body = method === "POST" ? { ...details, day } : details;
      let response;
      try {
        response = await request(path, { method, body: body && JSON.stringify(body) });
      } catch {
        throw new Error("Couldn’t reach Solace. Check your connection and try again.");
      }
      if (response.status === 409 || response.status === 404) {
        // Refresh records if another tab created or removed this day.
        retry();
        throw new Error("This entry changed elsewhere. Reloading your mood history.");
      }
      if (response.status === 422) throw new Error("Check the selected mood, factors, and note length.");
      if (!response.ok) throw new Error("We couldn’t save this change. Please try again.");
      const saved = method === "DELETE" ? null : await response.json();
      setEntries((current) => [
        ...current.filter((entry) => entry.day !== day),
        ...(saved ? [saved] : []),
      ]);
      return saved;
    } finally {
      mutation.current = false;
      setBusy(false);
    }
  }

  return { entries, status, retry, busy, change };
}
