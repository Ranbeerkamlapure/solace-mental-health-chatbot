import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import "./App.css";
import "./Solace.css";
import "./Mood.css";
import "./Journal.css";
import "./WorkspaceModules.css";
import Nav from "./components/Nav.jsx";
import Workspace from "./components/Workspace.jsx";
import MoodTracker from "./pages/MoodTracker.jsx";
import { dayKey, useMoods } from "./mood.js";
import JournalPage from "./pages/Journal.jsx";
import { promptForMood, useJournal } from "./journal.js";
import HomePage from "./pages/Home.jsx";
import AuthPage from "./pages/Auth.jsx";
import ChatPage from "./pages/Chat.jsx";
import ProfilePage from "./pages/Profile.jsx";
import InfoPage from "./pages/Info.jsx";
import { Overview } from "./pages/Overview.jsx";
import InsightsPage from "./pages/Insights.jsx";
import MemoryPage from "./pages/Memory.jsx";
import SupportPage from "./pages/Support.jsx";
import SettingsPage from "./pages/Settings.jsx";
import { usePreferences, useWorkspaceApi } from "./workspace.js";
import { API_URL } from "./config.js";

function SignedIn({ token, theme, themeChoice, setThemeChoice, toggleTheme, signOut, expireSession }) {
  const [page, setPage] = useState("overview");
  const [username, setUsername] = useState("");
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [message, setMessage] = useState("");
  const moods = useMoods(token, expireSession);
  const journal = useJournal(token, expireSession);
  const [journalLaunch, setJournalLaunch] = useState(null);
  const today = dayKey();
  const todayMood = moods.entries.find(({ day }) => day === today)?.mood;
  const [historyStatus, setHistoryStatus] = useState("loading");
  const [chatBusy, setChatBusy] = useState(false);
  const [clearing, setClearing] = useState(false);
  const request = useWorkspaceApi(token, expireSession);
  const preferences = usePreferences(request);
  const historyBlocked = clearing || chatBusy || historyStatus === "loading";
  const account = { token, onSessionExpired: expireSession, onNameChange: setUsername };

  useEffect(() => {
    const controller = new AbortController();
    async function loadName() {
      try {
        const response = await fetch(`${API_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (response.status === 401) expireSession();
        if (response.ok) setUsername((await response.json()).username);
      } catch {
        // The workspace can render without the account name.
      }
    }
    loadName();
    return () => controller.abort();
  }, [token, expireSession]);

  function openChat(id) {
    setActiveId(id);
    setPage("chat");
  }

  function talkAboutMood(draft) {
    setMessage(draft);
    openChat(null);
  }

  function navigate(next) {
    if (next === "journal") setJournalLaunch(null);
    setPage(next);
  }

  function openJournal(id) {
    setJournalLaunch({ id });
    setPage("journal");
  }

  function journalAboutMood(mood) {
    setJournalLaunch({ create: true, mood, prompt: promptForMood(mood) });
    setPage("journal");
  }

  async function clearHistory() {
    if (historyBlocked) return;
    setClearing(true);
    try {
      await request("/conversations", { method: "DELETE" });
      setConversations([]);
      setActiveId(null);
      setMessage("");
      setHistoryStatus("ready");
    } finally {
      setClearing(false);
    }
  }

  return (
    <Workspace page={page} username={username} theme={theme} toggleTheme={toggleTheme}
      navigate={navigate} signOut={signOut}>
      {page === "overview" && <Overview username={username} navigate={navigate} conversations={conversations}
        historyStatus={historyStatus} openChat={openChat} moods={moods} onTalk={talkAboutMood}
        journal={journal} openJournal={openJournal} onWrite={journalAboutMood} />}
      {page === "mood" && <MoodTracker data={moods} onTalk={talkAboutMood} onWrite={journalAboutMood} />}
      {page === "journal" && <JournalPage journal={journal} launch={journalLaunch} todayMood={todayMood} />}
      {page === "insights" && <InsightsPage moods={moods} journal={journal} navigate={navigate} today={today} />}
      {page === "memory" && <MemoryPage request={request} preferences={preferences} />}
      {page === "help" && <SupportPage request={request} />}
      {page === "settings" && <SettingsPage account={account} themeChoice={themeChoice} setThemeChoice={setThemeChoice}
        preferences={preferences} navigate={navigate} clearHistory={clearHistory} blocked={historyBlocked}
        clearing={clearing} signOut={signOut} />}
      <div className="chat-slot" hidden={page !== "chat"}>
        <ChatPage token={token} conversations={conversations} setConversations={setConversations}
          activeId={activeId} setActiveId={setActiveId} message={message} setMessage={setMessage} onNavigate={setPage} onSessionExpired={expireSession}
          historyStatus={historyStatus} setHistoryStatus={setHistoryStatus} visiblePage={page === "chat"}
          clearing={clearing} onBusyChange={setChatBusy} />
      </div>
      {page === "profile" && <ProfilePage {...account} theme={theme} onToggleTheme={toggleTheme} />}
    </Workspace>
  );
}

const systemThemeQuery = "(prefers-color-scheme: dark)";

function subscribeSystemTheme(listener) {
  const media = window.matchMedia(systemThemeQuery);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

function readSystemTheme() {
  return window.matchMedia(systemThemeQuery).matches;
}

function App() {
  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [page, setPage] = useState("home");
  const [notice, setNotice] = useState("");
  const [themeChoice, setThemeChoice] = useState(() => {
    const saved = localStorage.getItem("theme");
    return saved === "dark" || saved === "system" ? saved : "light";
  });
  const systemDark = useSyncExternalStore(subscribeSystemTheme, readSystemTheme);
  const theme = themeChoice === "system" ? (systemDark ? "dark" : "light") : themeChoice;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("theme", themeChoice);
  }, [theme, themeChoice]);

  function toggleTheme() {
    setThemeChoice(theme === "dark" ? "light" : "dark");
  }

  function go(newPage, message = "", section = "") {
    setPage(newPage);
    setNotice(message);
    if (section) {
      setTimeout(() => document.getElementById(section)?.scrollIntoView(), 50);
    } else {
      window.scrollTo(0, 0);
    }
  }

  function handleLogin(newToken) {
    localStorage.setItem("token", newToken);
    setToken(newToken);
  }

  function handleLogout() {
    localStorage.removeItem("token");
    setToken(null);
    go("home");
  }

  const handleSessionExpired = useCallback(() => {
    // A request from a previous session must not sign out a newer session.
    if (localStorage.getItem("token") !== token) return;
    localStorage.removeItem("token");
    setToken(null);
    setPage("login");
    setNotice("Your session expired. Please log in again.");
  }, [token]);

  if (token) return <SignedIn key={token} token={token} theme={theme} themeChoice={themeChoice}
    setThemeChoice={setThemeChoice} toggleTheme={toggleTheme}
    signOut={handleLogout} expireSession={handleSessionExpired} />;

  let content;
  if (page === "login" || page === "register") {
    content = <AuthPage key={page} mode={page} notice={notice} onNavigate={go} onLogin={handleLogin} />;
  } else if (["about", "privacy", "terms"].includes(page)) {
    content = <InfoPage key={page} kind={page} onNavigate={go} />;
  } else {
    content = <HomePage onNavigate={go} />;
  }

  return (
    <div className="site">
      <Nav page={page} onNavigate={go} theme={theme} onToggleTheme={toggleTheme} />
      {content}
    </div>
  );
}

export default App;
