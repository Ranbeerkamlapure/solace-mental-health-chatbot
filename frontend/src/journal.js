import { useCallback, useEffect, useState } from "react";
import { API_URL } from "./config.js";

export const JOURNAL_CATEGORIES = {
  "daily-life": "Daily life",
  gratitude: "Gratitude",
  growth: "Personal growth",
  relationships: "Relationships",
  "studies-work": "Studies & work",
  other: "Other",
};

export const JOURNAL_PROMPTS = [
  "What stayed with you today, and why?",
  "What is one small thing you’re grateful for today?",
  "What took energy today? What gave you some back?",
  "What would you say to a friend who felt the way you do?",
  "What is one thing you would like to make room for tomorrow?",
];

export function promptForMood(mood) {
  return ["very-low", "low"].includes(mood)
    ? "What felt heavy today, and what would make tomorrow a little easier?"
    : "Which moment had the biggest effect on your mood? What would you like to remember about it?";
}

export function useJournal(token, expireSession) {
  const [entries, setEntries] = useState([]);
  const [status, setStatus] = useState("loading");
  const [attempt, setAttempt] = useState(0);

  const request = useCallback(async (path = "", { method = "GET", data, signal } = {}) => {
    const timeout = AbortSignal.timeout(method === "POST" && path.endsWith("/reflection") ? 28000 : 15000);
    let response;
    try {
      response = await fetch(`${API_URL}/journal${path}`, {
        method,
        cache: "no-store",
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(data && { "Content-Type": "application/json" }),
        },
        body: data && JSON.stringify(data),
      });
    } catch {
      throw new Error("Couldn’t reach Solace. Check your connection and try again.");
    }
    if (response.status === 401) expireSession();
    if (!response.ok) {
      const messages = {
        404: "This journal entry is no longer available.",
        409: "This entry changed. Reopen it before requesting a reflection.",
        422: "Check the title, date, text length, and selected tags.",
        429: "Please wait before requesting another reflection.",
        503: path.endsWith("/reflection")
          ? "A reflection is unavailable right now. Your entry is still saved."
          : "Your journal is temporarily unavailable. Please try again.",
      };
      throw new Error(messages[response.status] ?? "Something went wrong. Please try again.");
    }
    return response.status === 204 ? null : response.json();
  }, [token, expireSession]);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const records = await request("", { signal: controller.signal });
        if (controller.signal.aborted) return;
        setEntries(records);
        setStatus("ready");
      } catch {
        if (!controller.signal.aborted) setStatus("error");
      }
    }
    load();
    return () => controller.abort();
  }, [request, attempt]);

  function reload() {
    setStatus("loading");
    setAttempt((current) => current + 1);
  }

  async function save(id, data) {
    const entry = await request(id ? `/${id}` : "", { method: id ? "PATCH" : "POST", data });
    const { id: savedId, title, day, mood, category, updated_at } = entry;
    setEntries((current) => [
      { id: savedId, title, day, mood, category, updated_at },
      ...current.filter((item) => item.id !== savedId),
    ]);
    return entry;
  }

  async function remove(id) {
    await request(`/${id}`, { method: "DELETE" });
    setEntries((current) => current.filter((item) => item.id !== id));
  }

  return { entries, status, reload, request, save, remove };
}
