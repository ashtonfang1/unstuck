import { CONCEPTS, CONCEPT_BY_ID, MICRO_LESSONS, PROBLEMS, PROBLEM_BY_ID } from '../engine/curriculum.js';
import { prettify } from '../engine/parser.js';
import { BKT_PARAMS, pickNextProblem } from '../engine/bkt.js';
import {
  TONES,
  TONE_LABELS,
  conceptStatus,
  pct,
  sumRepairs,
  formatDate
} from '../lib/ui.js';

const NODE_POS = {
  'inverse-ops': { x: 100, y: 60, short: 'Inverse ops' },
  'like-terms': { x: 100, y: 160, short: 'Like terms' },
  distribution: { x: 100, y: 260, short: 'Distribute' },
  'two-step': { x: 368, y: 60, short: 'Two-step' },
  fractions: { x: 368, y: 190, short: 'Fractions' },
  'variables-both-sides': { x: 624, y: 110, short: 'Both sides' }
};

// Prerequisite edges, matching CONCEPTS[].prereqs in curriculum.js.
const EDGES = [
  { from: 'inverse-ops', to: 'two-step', d: 'M 188 60 L 274 60' },
  { from: 'inverse-ops', to: 'fractions', d: 'M 188 60 C 236 60, 236 190, 274 190' },
  { from: 'distribution', to: 'fractions', d: 'M 188 260 C 236 260, 236 190, 274 190' },
  { from: 'two-step', to: 'fractions', d: 'M 368 93 L 368 151' },
  { from: 'two-step', to: 'variables-both-sides', d: 'M 456 60 C 496 60, 496 110, 530 110' },
  { from: 'like-terms', to: 'variables-both-sides', d: 'M 188 160 C 340 160, 350 110, 530 110' }
];

function ConceptGraph({ learner }) {
  const described = CONCEPTS.map((c) => {
    const st = conceptStatus(learner, c.id);
    return `${c.name}: ${st.attempts ? `${pct(st.pKnown)} percent, ${st.label}` : 'not started'}`;
  }).join('; ');
  return (
    <div className="graph-scroll">
      <svg
        className="concept-graph"
        viewBox="0 0 720 320"
        role="img"
        aria-label={`Concept map with prerequisites. ${described}.`}
      >
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#b3a48b" />
          </marker>
        </defs>
        {EDGES.map((e) => (
          <path
            key={`${e.from}-${e.to}`}
            d={e.d}
            fill="none"
            stroke="#b6a78f"
            strokeWidth="1.8"
            markerEnd="url(#arrow)"
            strokeLinecap="round"
          />
        ))}
        {CONCEPTS.map((c) => {
          const pos = NODE_POS[c.id];
          const st = conceptStatus(learner, c.id);
          const tone = TONES[st.tone];
          return (
            <g key={c.id} transform={`translate(${pos.x}, ${pos.y})`}>
              <title>{`${c.name}: ${st.attempts ? `${pct(st.pKnown)}%, ${st.label}` : 'not started'}`}</title>
              <rect x="-88" y="-33" width="176" height="66" rx="16" fill={tone.bg} stroke={tone.border} strokeWidth="1.6" />
              <text x="0" y="-4" textAnchor="middle" className="node-label" fill={tone.text}>{pos.short}</text>
              <text x="0" y="22" textAnchor="middle" className="node-pct" fill={tone.text}>
                {st.attempts ? `${pct(st.pKnown)}%` : '–'}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function Mastery({
  saved,
  demo,
  viewDemo,
  setViewDemo,
  onPractice,
  onReset,
  savedEmpty
}) {
  const learner = viewDemo ? demo : saved;
  const next = pickNextProblem(PROBLEMS, learner);
  const weak = next
    ? [...next.concepts]
        .map((id) => ({ id, pKnown: learner.concepts[id]?.pKnown ?? 0 }))
        .sort((a, b) => a.pKnown - b.pKnown)[0]
    : null;
  const sessions = Array.isArray(learner.sessions) ? learner.sessions : [];

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Mastery map</p>
        <h1>See what is actually learned.</h1>
        <p className="lede">
          Six skills, one probability each. A Bayesian estimate moves down when a slip points at a
          concept and up when you solve a problem or repair a mistake.
        </p>
      </header>

      <div className="toolbar">
        <div className="segmented" role="group" aria-label="Choose which learner data to show">
          <button
            type="button"
            className={!viewDemo ? 'active' : ''}
            aria-pressed={!viewDemo}
            onClick={() => setViewDemo(false)}
          >
            My progress
          </button>
          <button
            type="button"
            className={viewDemo ? 'active' : ''}
            aria-pressed={viewDemo}
            onClick={() => setViewDemo(true)}
          >
            Demo learner · Maya
          </button>
        </div>
        <button type="button" className="btn btn-ghost btn-small" onClick={onReset} disabled={savedEmpty}>
          Reset my progress
        </button>
      </div>

      {viewDemo && (
        <div className="notice" role="status">
          <strong>Demo learner.</strong> Maya is simulated: five practice sessions with a short
          history. Your own progress is saved separately in this browser and is not changed here.
        </div>
      )}

      <section className="stat-strip" aria-label="Summary">
        <div className="stat-card">
          <span className="stat-num">{learner.problemsSolved}</span>
          <span className="stat-label">Problems solved</span>
        </div>
        <div className="stat-card">
          <span className="stat-num">{learner.totalAttempts}</span>
          <span className="stat-label">Steps checked</span>
        </div>
        <div className="stat-card">
          <span className="stat-num">{learner.totalHints}</span>
          <span className="stat-label">Hints used</span>
        </div>
        <div className="stat-card">
          <span className="stat-num">{sumRepairs(learner)}</span>
          <span className="stat-label">Slips repaired</span>
        </div>
      </section>

      {next && weak && (
        <section className="next-card" aria-label="Next best problem">
          <div className="next-copy">
            <p className="eyebrow-inline">Next best problem</p>
            <h2 className="next-title">{next.title}</h2>
            <p className="next-eq">{prettify(next.equation)}</p>
            <p className="next-why">
              Builds on <strong>{CONCEPT_BY_ID[weak.id]?.name}</strong>, the lowest estimate this
              problem touches ({pct(weak.pKnown)}%).
            </p>
            <div className="chip-row">
              {next.concepts.map((cid) => (
                <span key={cid} className="skill-chip">{CONCEPT_BY_ID[cid]?.name}</span>
              ))}
            </div>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => onPractice(next.id)}>
            Practice this problem
          </button>
        </section>
      )}

      <section className="card graph-card" aria-label="Concept map">
        <div className="card-head-row">
          <div>
            <h2 className="card-title">Concept map</h2>
            <p className="card-sub">Arrows show prerequisites. Color and percent show the current estimate.</p>
          </div>
        </div>
        <ConceptGraph learner={learner} />
        <ul className="legend" aria-label="Mastery legend">
          {TONE_LABELS.map(([tone, label]) => (
            <li key={tone}>
              <i style={{ background: TONES[tone].bg, borderColor: TONES[tone].border }} aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>
      </section>

      <section className="concept-grid" aria-label="Concept details">
        {CONCEPTS.map((c) => {
          const st = conceptStatus(learner, c.id);
          const tone = TONES[st.tone];
          const data = learner.concepts[c.id] || { attempts: 0, correct: 0, hints: 0 };
          const lesson = MICRO_LESSONS[c.id];
          const pick = pickNextProblem(PROBLEMS.filter((p) => p.concepts.includes(c.id)), learner);
          return (
            <article className="card concept-card" key={c.id}>
              <header className="concept-head">
                <h3>{c.name}</h3>
                <span className={`chip tone-${st.tone}`}>{st.label}</span>
              </header>
              <div className="mastery-line">
                <span className="mastery-num">{st.attempts ? `${pct(st.pKnown)}%` : '–'}</span>
                <div className="bar bar-lg" aria-hidden="true">
                  <span style={{ width: `${st.attempts ? pct(st.pKnown) : 0}%`, background: tone.bar }} />
                </div>
              </div>
              <p className="concept-blurb">{c.blurb}</p>
              <div className="rule-box">
                <span className="rule-label">Rule to remember</span>
                <p>{lesson.rule}</p>
                <p className="rule-example"><span className="math">{lesson.example}</span></p>
              </div>
              <footer className="concept-foot">
                <span className="concept-stats">
                  {data.attempts} attempt{data.attempts === 1 ? '' : 's'} · {data.correct} correct · {data.hints} hint{data.hints === 1 ? '' : 's'}
                </span>
                {pick && (
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => onPractice(pick.id)}>
                    Practice this
                  </button>
                )}
              </footer>
            </article>
          );
        })}
      </section>

      {sessions.length > 0 && (
        <section className="card sessions-card" aria-label="Recent practice">
          <h2 className="card-title">Recent practice</h2>
          <ul className="session-list">
            {sessions.slice(0, 5).map((s) => {
              const p = PROBLEM_BY_ID[s.problemId];
              return (
                <li key={s.id} className="session-row">
                  <div className="session-main">
                    <span className="session-title">{s.title || p?.title || s.problemId}</span>
                    <span className="session-eq">{p ? prettify(p.equation) : ''}</span>
                  </div>
                  <span className="session-meta">
                    {formatDate(s.startedAt || s.endedAt)}
                    {s.invalidSteps > 0 ? ` · ${s.invalidSteps} slip${s.invalidSteps === 1 ? '' : 's'}` : ''}
                    {s.hints > 0 ? ` · ${s.hints} hint${s.hints === 1 ? '' : 's'}` : ''}
                  </span>
                  <span className={`chip ${s.solved ? 'tone-good' : 'tone-mid'}`}>{s.solved ? 'Solved' : 'In progress'}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="card explainer-card" aria-label="How mastery is estimated">
        <h2 className="card-title">How the estimate works</h2>
        <p className="explainer-text">
          Each concept carries a Bayesian Knowledge Tracing estimate: the probability that the
          skill is learned. A diagnosed slip counts as one incorrect observation for the concept
          it points at. A solved problem counts as one correct observation for each skill it uses.
          A correct step right after a slip is logged as a repair. Priors and transition values
          are fixed in <code>src/engine/bkt.js</code>, not fitted to student data. Concepts with
          no attempts yet show “Not started” instead of a percent.
        </p>
        <details className="params">
          <summary>Show BKT parameters</summary>
          <div className="table-wrap">
            <table className="data-table compact">
              <thead>
                <tr>
                  <th scope="col">Concept</th>
                  <th scope="col">Prior p(L0)</th>
                  <th scope="col">Learn p(T)</th>
                  <th scope="col">Guess p(G)</th>
                  <th scope="col">Slip p(S)</th>
                </tr>
              </thead>
              <tbody>
                {CONCEPTS.map((c) => {
                  const p = BKT_PARAMS[c.id];
                  return (
                    <tr key={c.id}>
                      <th scope="row">{c.name}</th>
                      <td>{p.pL0.toFixed(2)}</td>
                      <td>{p.pT.toFixed(2)}</td>
                      <td>{p.pG.toFixed(2)}</td>
                      <td>{p.pS.toFixed(2)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </details>
      </section>
    </div>
  );
}
