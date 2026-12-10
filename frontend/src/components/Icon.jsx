const paths = {
  overview: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  chat: "M21 11.5a8 8 0 0 1-8 8H4l2-4a8 8 0 1 1 15-4Z",
  mood: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM8 14c2 3 6 3 8 0M9 9h.01M15 9h.01",
  journal: "M5 4h14v16H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm-1 13h15M8 8h7m-7 4h5",
  insights: "M3 3v18h18M7 16l4-5 4 2 5-7",
  memory: "M12 21v-8m0 4C5 17 3 13 3 8c5 0 9 2 9 9Zm0-4c0-6 4-9 9-9 0 5-3 9-9 9Z",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3h.01",
  settings: "M4 7h16M4 17h16M8 4v6m8 4v6",
  user: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a8 5 0 0 1 16 0v2",
  logout: "M10 4H4v16h6m0-8h11m-4-4 4 4-4 4",
  panel: "M3 5h18v14H3zM9 5v14",
  history: "M3 12a9 9 0 1 1 2.6 6.4M3 5v7h7m2-5v5l3 2",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  up: "M12 20V4m-6 6 6-6 6 6",
  plus: "M12 5v14M5 12h14",
  close: "m6 6 12 12M18 6 6 18",
  trash: "M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  spark: "M12 2c0 6 4 10 10 10-6 0-10 4-10 10 0-6-4-10-10-10 6 0 10-4 10-10Z",
  sun: "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1",
};

export default function Icon({ name, size = 20 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor"
      strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}
