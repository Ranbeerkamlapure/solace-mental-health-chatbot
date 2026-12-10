import { useCallback, useEffect, useRef, useState } from "react";
import { API_URL } from "./config.js";

export function useWorkspaceApi(token, onSessionExpired) {
  return useCallback(async (path, { method = "GET", body, signal } = {}) => {
    const timeout = AbortSignal.timeout(15000);
    let response;
    try {
      response = await fetch(`${API_URL}${path}`, {
        method, cache: "no-store",
        signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(body && { "Content-Type": "application/json" }),
        },
        body: body && JSON.stringify(body),
      });
    } catch {
      throw new Error("Couldn’t reach Solace. Please try again.");
    }
    if (response.status === 401) onSessionExpired();
    if (!response.ok) {
      const { detail } = await response.json().catch(() => ({}));
      throw new Error(typeof detail === "string" ? detail : response.status === 422
        ? "Check the information you entered and try again." : "Solace couldn’t save or load this change.");
    }
    return response.status === 204 ? null : response.json();
  }, [token, onSessionExpired]);
}

export function usePreferences(request) {
  const [value, setValue] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const data = await request("/preferences", { signal: controller.signal });
        if (!controller.signal.aborted) setValue(data);
      } catch (error) {
        if (!controller.signal.aborted) setLoadError(error.message);
      }
    }
    load();
    return () => controller.abort();
  }, [request, attempt]);

  async function save(changes) {
    if (!value || saving.current) return;
    saving.current = true;
    setBusy(true);
    setSaveError("");
    setNotice("");
    try {
      setValue(await request("/preferences", { method: "PATCH", body: changes }));
      setNotice("Preferences saved.");
    } catch (error) {
      setSaveError(error.message);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return {
    value, loadError, saveError, notice, busy, save,
    retry() { setLoadError(""); setAttempt((current) => current + 1); },
  };
}
