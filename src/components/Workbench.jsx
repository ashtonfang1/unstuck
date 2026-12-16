import { useEffect, useRef, useState } from 'react';
import { PROBLEMS, PROBLEM_BY_ID, conceptName } from '../engine/curriculum.js';
import { prettify } from '../engine/parser.js';
import { pickNextProblem } from '../engine/bkt.js';
import CoachPanel from './CoachPanel.jsx';
import { TONES, conceptStatus, pct } from '../lib/ui.js';

const KEYS = [
  { label: '7', insert: '7' }, { label: '8', insert: '8' }, { label: '9', insert: '9' }, { label: 'x', insert: 'x' }, { label: '⌫', action: 'back', aria: 'Backspace' },
  { label: '4', insert: '4' }, { label: '5', insert: '5' }, { label: '6', insert: '6' }, { label: '(', insert: '(' }, { label: ')', insert: ')' },
  { label: '1', insert: '1' }, { label: '2', insert: '2' }, { label: '3', insert: '3' }, { label: '−', insert: '−', aria: 'Minus' }, { label: '+', insert: '+' },
  { label: '0', insert: '0' }, { label: '.', insert: '.' }, { label: '/', insert: '/' }, { label: '=', insert: '=' }, { label: 'C', action: 'clear', aria: 'Clear line' }
];

function Difficulty({ level }) {
  return (
    <span className="difficulty" aria-label={`Difficulty ${level} of 3`} title={`Difficulty ${level} of 3`}>
      {[1, 2, 3].map((n) => (
        <i key={n} className={n <= level ? 'on' : ''} aria-hidden="true" />
      ))}
    </span>
  );
}

export default function Workbench({
  problem,
  work,
  learner,
  onStartProblem,
  onSubmit,
  onRevealHint,
  onNextProblem,
  onRestart
}) {
  const [input, setInput] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const inputRef = useRef(null);
  const bankRef = useRef(null);

  useEffect(() => {
    setInput('');
    setPickerOpen(false);
  }, [problem.id]);

  const problemIndex = PROBLEMS.findIndex((p) => p.id === problem.id);
  const solvedSet = new Set((learner.sessions || []).filter((s) => s.solved).map((s) => s.problemId));
  const nextProblem = work.nextProblemId ? PROBLEM_BY_ID[work.nextProblemId] : null;
  const suggestion = pickNextProblem(PROBLEMS, learner, problem.id);

  function focusInput() {
    if (inputRef.current) inputRef.current.focus();
  }

  function pressKey(key) {
    if (key.action === 'back') setInput((v) => v.slice(0, -1));
    else if (key.action === 'clear') setInput('');
    else setInput((v) => v + key.insert);
    focusInput();
  }

  function handleSubmit(e) {
    e.preventDefault();
    const outcome = onSubmit(input);
    if (outcome === 'clear') {
      setInput('');
      focusInput();
    }
  }

  function openPicker() {
    setPickerOpen((open) => {
      const next = !open;
      if (next) {
        setTimeout(() => bankRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 30);
      }
      return next;
    });
  }

  const totalLines = work.steps.length + 1;
  const summaryParts = [`${totalLines} line${totalLines === 1 ? '' : 's'} in your notebook`];
  if (work.stats.invalidSteps > 0) {
    summaryParts.push(`${work.stats.invalidSteps} slip${work.stats.invalidSteps === 1 ? '' : 's'} diagnosed`);
  }
  if (work.stats.hints > 0) {
    summaryParts.push(`${work.stats.hints} hint${work.stats.hints === 1 ? '' : 's'} used`);
  }

  return (
    <div className="page">
      <header className="page-head workbench-head">
        <div>
          <p className="eyebrow">Workbench</p>
          <h1>Find the step. Fix the idea.</h1>
        </div>
        <p className="lede">
          Solve one line at a time. Unstuck checks each line for balance. When a step slips, it
          names the misconception and asks the next question.
        </p>
      </header>

      <div className="work-grid">
        <div className="work-main">
          {pickerOpen && (
            <section className="bank card" ref={bankRef} aria-label="Problem bank">
              <div className="bank-head">
                <div>
                  <h2 className="card-title">Problem bank</h2>
                  <p className="card-sub">Eight linear equations, from warm-up to challenge.</p>
                </div>
                {suggestion && suggestion.id !== problem.id && (
                  <button
                    type="button"
                    className="smart-pick"
                    onClick={() => onStartProblem(suggestion.id)}
                  >
                    <span className="smart-label">Smart pick</span>
                    <span className="smart-title">{suggestion.title}</span>
                    <span className="smart-eq">{prettify(suggestion.equation)}</span>
                  </button>
                )}
              </div>
              <div className="bank-grid">
                {PROBLEMS.map((p, i) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`bank-item${p.id === problem.id ? ' current' : ''}`}
                    onClick={() => onStartProblem(p.id)}
                    aria-current={p.id === problem.id ? 'true' : undefined}
                  >
                    <span className="bank-num">{String(i + 1).padStart(2, '0')}</span>
                    <span className="bank-body">
                      <span className="bank-title">
                        {p.title}
                        {solvedSet.has(p.id) && <span className="bank-done">Solved</span>}
                      </span>
                      <span className="bank-eq">{prettify(p.equation)}</span>
                      <span className="bank-meta">{p.tag}</span>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="problem-card card" aria-label="Current problem">
            <header className="problem-head">
              <div className="problem-meta">
                <span className="problem-count">Problem {problemIndex + 1} of {PROBLEMS.length}</span>
                <span className="chip">{problem.tag}</span>
              </div>
              <div className="problem-actions">
                <Difficulty level={problem.difficulty} />
                <button
                  type="button"
                  className="btn btn-ghost btn-small"
                  onClick={openPicker}
                  aria-expanded={pickerOpen}
                >
                  {pickerOpen ? 'Hide bank' : 'Problem bank'}
                </button>
              </div>
            </header>

            <h2 className="problem-title">{problem.title}</h2>
            <p className="equation-display">{prettify(problem.equation)}</p>

            <div className="problem-skills">
              <span className="skills-label">Skills</span>
              <div className="chip-row">
                {problem.concepts.map((c) => (
                  <span key={c} className="skill-chip">{conceptName(c)}</span>
                ))}
              </div>
              {!work.solved && (work.steps.length > 0 || work.scratch) && (
                <button type="button" className="link-btn" onClick={onRestart}>Restart problem</button>
              )}
            </div>
          </section>

          <section className="notebook-card card" aria-label="Your solution">
            <ol className="notebook">
              <li className="line line-given">
                <span className="line-no">1</span>
                <span className="line-eq">{prettify(problem.equation)}</span>
                <span className="line-side"><span className="given-tag">Given</span></span>
              </li>
              {work.steps.map((step, i) => {
                const isFinal = work.solved && i === work.steps.length - 1;
                return (
                  <li key={i} className={`line ${isFinal ? 'line-final' : 'line-ok'}`}>
                    <span className="line-no">{i + 2}</span>
                    <span className="line-eq">{step.text}</span>
                    <span className="line-side">
                      <span className="ok-mark" aria-hidden="true">✓</span>
                      <span className="note">{step.note || 'Valid step'}</span>
                    </span>
                  </li>
                );
              })}
              {work.scratch && !work.solved && (
                <li className="line line-scratch">
                  <span className="line-no">{work.steps.length + 2}</span>
                  <span className="line-eq">{work.scratch.text}</span>
                  <span className="line-side"><span className="scratch-tag">Not accepted yet</span></span>
                </li>
              )}
            </ol>
            {work.steps.length === 0 && !work.scratch && (
              <p className="notebook-hint">
                Type your first move on the line that starts the equation. A good first move touches both sides.
              </p>
            )}
          </section>

          {work.solved ? (
            <section className="solved-card" aria-live="polite">
              <div className="solved-mark" aria-hidden="true">✓</div>
              <div className="solved-body">
                <p className="eyebrow-inline">Solved</p>
                <h2>{work.solvedLine}</h2>
                <p>
                  Every line kept the same balance. {summaryParts.join(' · ')}.
                </p>
                <div className="solved-actions">
                  {nextProblem && (
                    <button type="button" className="btn btn-primary" onClick={onNextProblem}>
                      Next problem: {nextProblem.title}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => { if (!pickerOpen) openPicker(); }}
                  >
                    Pick another problem
                  </button>
                </div>
                {nextProblem && (
                  <p className="solved-next">Up next: <span className="math">{prettify(nextProblem.equation)}</span></p>
                )}
              </div>
            </section>
          ) : (
            <section className="entry-card card" aria-label="Enter your next line">
              <form onSubmit={handleSubmit} className="entry-form" noValidate>
                <label htmlFor="next-line" className="entry-label">Next line</label>
                <div className="entry-row">
                  <input
                    id="next-line"
                    ref={inputRef}
                    className="math-input"
                    type="text"
                    inputMode="text"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck="false"
                    placeholder="Type the next line of your solution"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    aria-describedby={work.error ? 'entry-error' : 'entry-tip'}
                    aria-invalid={work.error ? 'true' : undefined}
                  />
                  <button type="submit" className="btn btn-primary">Check step</button>
                </div>
                {work.error ? (
                  <p className="entry-error" id="entry-error" role="alert">{work.error}</p>
                ) : (
                  <p className="entry-tip" id="entry-tip">
                    Use numbers, x, + − × ÷ and parentheses. Example: 2x = 10. Press Enter to check.
                  </p>
                )}
              </form>
              <div className="keypad" role="group" aria-label="Math keypad">
                {KEYS.map((key) => (
                  <button
                    key={key.label}
                    type="button"
                    className={`key${key.action ? ' key-action' : ''}${key.label === 'x' ? ' key-var' : ''}`}
                    onClick={() => pressKey(key)}
                    aria-label={key.aria || key.label}
                  >
                    {key.label}
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="sidebar" aria-label="Coach and skills">
          <CoachPanel feedback={work.feedback} onRevealHint={onRevealHint} />
          <section className="card skills-card">
            <h2 className="card-title">Skills in this problem</h2>
            {problem.concepts.map((cid) => {
              const status = conceptStatus(learner, cid);
              const tone = TONES[status.tone];
              return (
                <div className="skill-row" key={cid}>
                  <div className="skill-top">
                    <span className="skill-name">{conceptName(cid)}</span>
                    <span className="skill-val">{status.attempts ? `${pct(status.pKnown)}%` : 'New'}</span>
                  </div>
                  <div className="bar">
                    <span
                      style={{
                        width: status.attempts ? `${Math.max(4, pct(status.pKnown))}%` : '0%',
                        background: tone.bar
                      }}
                    />
                  </div>
                  <span className="skill-sub">{status.label}</span>
                </div>
              );
            })}
            <p className="side-note">
              Estimates update after you solve a problem or repair a slip. Your progress stays in
              this browser.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
