import { useEffect, useRef, useState } from "react";
import Icon from "./Icon.jsx";
import { Logo, ThemeButton } from "./Nav.jsx";

import { sections } from "../sections.js";

export default function Workspace({ page, username, theme, toggleTheme, navigate, signOut, children }) {
  const [collapsed, setCollapsed] = useState(false);
  const drawer = useRef(null);
  const title = sections.find(([key]) => key === page)?.[1] ?? "Your profile";

  function changePage(nextPage) {
    drawer.current?.close();
    navigate(nextPage);
  }

  useEffect(() => {
    const main = document.getElementById("workspace-main");
    main?.scrollTo(0, 0);
    main?.focus({ preventScroll: true });
  }, [page]);

  function links(mobile = false) {
    return (
      <>
        <div className="rail-head">
          <button className="brand" onClick={() => changePage("overview")} aria-label="Solace overview">
            <Logo /><span className="rail-label">Solace</span>
          </button>
          {mobile && <button className="icon-button" onClick={() => drawer.current.close()} aria-label="Close navigation"><Icon name="close" /></button>}
        </div>
        <nav className="rail-links" aria-label="Workspace">
          {sections.map(([key, label, icon]) => (
            <button key={key} className="rail-link" title={label} aria-label={label}
              aria-current={page === key ? "page" : undefined} onClick={() => changePage(key)}>
              <Icon name={icon} /><span className="rail-label">{label}</span>
            </button>
          ))}
        </nav>
        <div className="rail-account">
          <button className="rail-link" title="Your profile" aria-label="Your profile"
            aria-current={page === "profile" ? "page" : undefined} onClick={() => changePage("profile")}>
            <Icon name="user" /><span className="rail-label">{username || "Your profile"}</span>
          </button>
          <button className="rail-link" title="Sign out" aria-label="Sign out" onClick={signOut}>
            <Icon name="logout" /><span className="rail-label">Sign out</span>
          </button>
        </div>
      </>
    );
  }

  return (
    <div className={`app-shell ${collapsed ? "rail-collapsed" : ""}`}>
      <aside className="workspace-rail" id="workspace-rail">{links()}</aside>
      <dialog className="workspace-drawer" ref={drawer} aria-label="Workspace navigation">{links(true)}</dialog>
      <div className="workspace-main">
        <header className="workspace-top">
          <button className="icon-button desktop-toggle" onClick={() => setCollapsed(!collapsed)}
            aria-controls="workspace-rail" aria-expanded={!collapsed} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
            <Icon name="panel" />
          </button>
          <button className="icon-button mobile-toggle" onClick={() => drawer.current.showModal()} aria-label="Open navigation" aria-haspopup="dialog">
            <Icon name="panel" />
          </button>
          <span>{title}</span>
          <ThemeButton theme={theme} onToggleTheme={toggleTheme} />
        </header>
        <div className="workspace-content" id="workspace-main" tabIndex={-1}>{children}</div>
      </div>
    </div>
  );
}
