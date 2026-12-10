import { useEffect, useState } from "react";
import Icon from "./Icon.jsx";

const DURATION = 40;
const SENSES = [
  ["5", "things you can see"],
  ["4", "things you can feel"],
  ["3", "things you can hear"],
  ["2", "things you can smell"],
  ["1", "thing you can taste"],
];

function BreathingExercise() {
  const [elapsed, setElapsed] = useState(0);
  const [startedAt, setStartedAt] = useState(null);
  const complete = elapsed === DURATION;
  const running = startedAt !== null && !complete;
  const remaining = DURATION - elapsed;
  const phase = complete ? "Exercise complete" : elapsed % 8 < 4 ? "Breathe in" : "Breathe out";

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setElapsed(Math.min(DURATION, Math.floor((Date.now() - startedAt) / 1000))), 100);
    return () => clearInterval(timer);
  }, [running, startedAt]);

  function toggle() {
    if (running) {
      setElapsed(Math.min(DURATION, Math.floor((Date.now() - startedAt) / 1000)));
      setStartedAt(null);
      return;
    }
    if (complete) setElapsed(0);
    setStartedAt(Date.now() - (complete ? 0 : elapsed * 1000));
  }

  return (
    <div className="breathing-guide">
      <h3>Guided breathing</h3>
      <p>Follow five gentle breaths, four seconds in and four seconds out. Pause whenever you like.</p>
      <div className="breathing-display">
        <span key={`${Math.floor(elapsed / 4)}-${running}`} aria-hidden="true"
          className={`breath-orb ${running ? "breath-moving" : ""} ${elapsed % 8 < 4 ? "breath-in" : "breath-out"}`}
          style={{ "--breath-offset": `${-(elapsed % 4)}s` }} />
        <div>
          <p className="breath-phase" role="status">{running || complete ? phase : elapsed ? "Paused" : "Ready to begin"}</p>
          <p><span className="breath-time">{remaining}s</span> remaining</p>
        </div>
      </div>
      <progress className="exercise-progress" aria-label="Breathing progress" value={elapsed} max={DURATION} />
      <div className="chat-exercise-actions">
        <button className="btn btn-primary btn-small" onClick={toggle}>
          {running ? "Pause" : complete ? "Start again" : elapsed ? "Resume" : "Start breathing"}
        </button>
        <button className="btn btn-outline btn-small" disabled={!running && !elapsed} onClick={() => {
          setStartedAt(null);
          setElapsed(0);
        }}>Reset timer</button>
      </div>
    </div>
  );
}

function GroundingExercise() {
  const [checked, setChecked] = useState([]);
  return (
    <div>
      <h3>5-4-3-2-1 grounding</h3>
      <p>Notice what’s around you. Check each step as you go, and take the steps at your own pace.</p>
      <fieldset className="grounding-steps">
        <legend className="visually-hidden">Grounding steps</legend>
        {SENSES.map(([number, text]) => (
          <label key={number}>
            <input type="checkbox" checked={checked.includes(number)} onChange={(event) => {
              setChecked((current) => event.target.checked ? [...current, number] : current.filter((step) => step !== number));
            }} />
            <span><strong>{number}</strong> {text}</span>
          </label>
        ))}
      </fieldset>
      <progress className="exercise-progress" aria-label="Grounding progress" value={checked.length} max={SENSES.length} />
      <p role="status">{checked.length === SENSES.length ? "Grounding exercise complete." : `${checked.length} of 5 steps complete`}</p>
      <div className="chat-exercise-actions">
        <button className="btn btn-outline btn-small" disabled={!checked.length} onClick={() => setChecked([])}>Reset checklist</button>
      </div>
    </div>
  );
}

export default function ChatExercises() {
  const [exercise, setExercise] = useState("breathing");
  return (
    <>
      <div className="exercise-switch" role="group" aria-label="Choose an exercise">
        <button className="btn btn-outline btn-small" aria-pressed={exercise === "breathing"} onClick={() => setExercise("breathing")}>
          <Icon name="sun" size={17} /> Breathing
        </button>
        <button className="btn btn-outline btn-small" aria-pressed={exercise === "grounding"} onClick={() => setExercise("grounding")}>
          <Icon name="mood" size={17} /> Grounding
        </button>
      </div>
      {exercise === "breathing" ? <BreathingExercise /> : <GroundingExercise />}
    </>
  );
}
