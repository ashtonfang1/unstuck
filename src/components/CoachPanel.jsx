import { conceptName } from '../engine/curriculum.js';
import { misconceptionLabel } from '../engine/diagnose.js';

const HINT_LABELS = ['Nudge', 'Clue', 'Micro-example'];
const HINT_BUTTONS = ['Give me a nudge', 'One more clue', 'Show a micro-example'];

function IdleCoach() {
  return (
    <section className="coach-card coach-idle" aria-label="Coach">
      <p className="coach-eyebrow">Coach</p>
      <h2 className="coach-title">I look at each line, not just the answer.</h2>
      <p className="coach-text">
        Type the next line of your work. I check it against the line above. A valid line moves
        into your notebook. If something slipped, I show you what changed and ask one question.
      </p>
      <ul className="coach-list">
        <li>Is the new line equivalent to the line above?</li>
        <li>Did you isolate x with the right value?</li>
        <li>If not, which idea slipped?</li>
        <li>What question gets you moving again?</li>
      </ul>
      <p className="coach-foot">No answer key. No final line handed to you.</p>
    </section>
  );
}

function AcceptedCoach({ feedback }) {
  return (
    <section className="coach-card coach-accepted" aria-live="polite">
      <p className="coach-eyebrow">Step accepted</p>
      <h2 className="coach-title">That step holds.</h2>
      <p className="coach-text">{feedback.note}</p>
      {feedback.repaired && (
        <div className="repair-note">
          <span className="repair-badge">Repaired</span>
          <p>
            You fixed an earlier slip: {misconceptionLabel(feedback.repaired)}. A repair counts as
            evidence that you can catch and correct it.
          </p>
        </div>
      )}
      <p className="coach-foot">Keep going. What is the next single move?</p>
    </section>
  );
}

function DiagnosisCoach({ feedback, onRevealHint }) {
  const d = feedback.diagnosis;
  const revealed = feedback.revealed || 0;
  return (
    <section className="coach-card coach-diagnosis" aria-live="polite">
      <p className="coach-eyebrow">Coach · let’s look at this step</p>
      <h2 className="coach-title">{d.title}</h2>
      <span className="coach-concept">{conceptName(d.conceptId)}</span>

      <div className="coach-block">
        <h3>What changed</h3>
        <p>{d.whatChanged}</p>
      </div>

      <div className="coach-question">
        <span className="q-label">Your turn to think</span>
        <p>{d.question}</p>
      </div>

      {revealed > 0 && (
        <ol className="hint-list" aria-label="Hints revealed">
          {d.hints.slice(0, revealed).map((hint, i) => (
            <li key={i} className="hint-item">
              <span className="hint-badge">{HINT_LABELS[i]}</span>
              <p>{hint}</p>
            </li>
          ))}
        </ol>
      )}

      {revealed < 3 ? (
        <button type="button" className="btn btn-soft" onClick={onRevealHint}>
          {HINT_BUTTONS[revealed]}
        </button>
      ) : (
        <p className="coach-foot coach-foot-strong">
          Try the step again in your notebook. These hints stay here while you work.
        </p>
      )}
      <p className="coach-foot">Hints are prompts and examples, never the next line. Nothing here gives away the answer.</p>
    </section>
  );
}

export default function CoachPanel({ feedback, onRevealHint }) {
  if (feedback.type === 'accepted') return <AcceptedCoach feedback={feedback} />;
  if (feedback.type === 'diagnosis') return <DiagnosisCoach feedback={feedback} onRevealHint={onRevealHint} />;
  return <IdleCoach />;
}
