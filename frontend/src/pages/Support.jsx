import { useState } from "react";
import ChatExercises from "../components/ChatExercises.jsx";

const FAQs = [
  ["Can Solace replace professional care?", "Solace offers tools for reflection and general wellbeing. It is not a replacement for professional mental health care, diagnosis, treatment, or emergency support."],
  ["How do mood check-ins work?", "You can save one check-in per day. Open the Mood Tracker calendar to read, edit, or delete an entry. Personal Insights uses your recorded moods and journal dates."],
  ["When does Groq receive my information?", "Solace sends your chat message and recent turns to Groq for a reply. If AI Memory is on, relevant memories you saved may be included. Journal text is shared only when you approve a reflection for that entry."],
  ["Can I remove my chats or memories?", "Open Settings to clear saved chats or AI Memory to delete an individual memory. You can also turn memory use off while keeping your saved entries."],
];

export default function SupportPage({ request }) {
  const [topic, setTopic] = useState("suggestion");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (busy || message.trim().length < 5) return;
    setBusy(true);
    setError("");
    setSent(false);
    try {
      await request("/support/feedback", { method: "POST", body: { topic, message } });
      setMessage("");
      setSent(true);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="wellness-page">
      <header className="module-heading"><h1 className="workspace-title">Help &amp; Support</h1>
        <p>Solace supports reflection and wellbeing. It is not a replacement for professional mental health care.</p></header>
      <div className="module-grid">
        <section className="wellness-card support-resources module-full">
          <h2>Get help in India</h2>
          <div>
            <article>
              <h3>Emergency response</h3>
              <p>If you or someone else is in immediate danger, call India’s emergency number for urgent assistance.</p>
              <a className="btn btn-outline btn-small" href="tel:112">Call 112</a>
              <p><a className="text-link" href="https://www.mha.gov.in/emergency-response-support-system-erss">Ministry of Home Affairs</a></p>
            </article>
            <article>
              <h3>Tele-MANAS</h3>
              <p>Free mental health support from trained counsellors, available around the clock.</p>
              <a className="btn btn-outline btn-small" href="tel:+9114416?oai_link_source=model_response_hotline">Call 14416</a>
              <p><a className="text-link" href="https://telemanas.mohfw.gov.in/home?oai_link_source=model_response_hotline">Government of India Tele-MANAS</a></p>
            </article>
          </div>
        </section>
        <section className="wellness-card">
          <h2>Frequently asked questions</h2>
          <div className="support-faq">{FAQs.map(([question, answer]) => (
            <details key={question}><summary>{question}</summary><p>{answer}</p></details>
          ))}</div>
        </section>
        <section className="wellness-card support-exercises">
          <h2>Breathing and grounding</h2>
          <ChatExercises />
        </section>
        <section className="wellness-card module-full">
          <h2>Send product feedback</h2>
          <p>Share a suggestion or report a problem with Solace. This form is for product feedback and isn’t monitored for urgent support.</p>
          <form className="module-form" onSubmit={submit}>
            <label>Topic<select value={topic} disabled={busy} onChange={(event) => setTopic(event.target.value)}>
              <option value="suggestion">Suggestion</option><option value="problem">Report a problem</option><option value="other">Other</option>
            </select></label>
            <label>Feedback<textarea rows={4} required minLength={5} maxLength={1200} value={message}
              disabled={busy} onChange={(event) => { setMessage(event.target.value); setSent(false); }} /></label>
            <div className="mood-actions"><button className="btn btn-primary btn-small" disabled={busy || message.trim().length < 5} type="submit">
              {busy ? "Sending…" : "Send feedback"}
            </button></div>
            {sent && <p role="status">Thanks. Your feedback was saved.</p>}
            {error && <p className="notice error" role="alert">{error}</p>}
          </form>
        </section>
      </div>
    </main>
  );
}
