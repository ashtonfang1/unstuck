import { useEffect, useState } from 'react';
import { PROBLEMS, PROBLEM_BY_ID } from './engine/curriculum.js';
import { checkStep } from './engine/checker.js';
import {
  createFreshLearner,
  loadLearner,
  saveLearner,
  recordHint,
  recordInvalid,
  recordValidStep,
  recordSolved,
  recordSession
} from './engine/learner.js';
import { createDemoLearner } from './engine/demo.js';
import { pickNextProblem } from './engine/bkt.js';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import Workbench from './components/Workbench.jsx';
import Mastery from './components/Mastery.jsx';
import Classroom from './components/Classroom.jsx';
import Evidence from './components/Evidence.jsx';

const NAV = [
  { id: 'workbench', label: 'Workbench' },
  { id: 'mastery', label: 'Mastery' },
  { id: 'classroom', label: 'Classroom' },
  { id: 'evidence', label: 'Evidence' }
];

const ROUTES = NAV.map((n) => n.id);
const REPO_URL = 'https://github.com/ashtonfang1/unstuck';

function readRoute() {
  if (typeof window === 'undefined') return 'workbench';
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  if (ROUTES.includes(raw)) return raw;
  if (window.location.hash && window.location.hash !== '#/workbench') {
    // Keep the URL and the rendered view in agreement for unknown hashes.
    try {
      window.history.replaceState(null, '', '#/workbench');
    } catch {
      // History can be blocked in some embedded contexts; the view still renders.
    }
  }
  return 'workbench';
}

function makeWork(problemId) {
  return {
    problemId,
    steps: [],
    solved: false,
    solvedLine: null,
    nextProblemId: null,
    scratch: null,
    feedback: { type: 'idle' },
    error: null,
    stats: { invalidSteps: 0, validSteps: 0, hints: 0 },
    codes: [],
    startedAt: Date.now()
  };
}

export default function App() {
  const [route, setRoute] = useState(readRoute);
  const [saved, setSaved] = useState(() => loadLearner());
  const [demo] = useState(() => createDemoLearner());
  const [viewDemo, setViewDemo] = useState(
    () => saved.totalAttempts === 0 && saved.sessions.length === 0
  );
  const [work, setWork] = useState(() => makeWork(PROBLEMS[0].id));

  useEffect(() => {
    saveLearner(saved);
  }, [saved]);

  useEffect(() => {
    const onHash = () => {
      setRoute(readRoute());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const problem = PROBLEM_BY_ID[work.problemId];
  const savedEmpty = saved.totalAttempts === 0 && saved.sessions.length === 0;

  function navigate(to) {
    if (window.location.hash !== `#/${to}`) {
      window.location.hash = `#/${to}`;
    } else {
      setRoute(to);
    }
    window.scrollTo(0, 0);
  }

  function startProblem(id) {
    if (!PROBLEM_BY_ID[id]) return;
    setWork(makeWork(id));
    navigate('workbench');
  }

  function leaveDemo() {
    if (viewDemo) setViewDemo(false);
  }

  /** Grade one typed line. Returns "clear" when the input can be cleared, "keep" otherwise. */
  function submitLine(raw) {
    if (work.solved) return 'keep';
    const prevText = work.steps.length ? work.steps[work.steps.length - 1].text : problem.equation;
    const res = checkStep(problem, prevText, raw);

    if (res.status === 'syntax' || res.status === 'out-of-scope') {
      setWork({ ...work, error: res.error.message });
      return 'keep';
    }

    if (res.status === 'valid') {
      const repaired = saved.pendingRepair ? saved.pendingRepair.code : null;
      setSaved(recordValidStep(saved));
      leaveDemo();
      setWork({
        ...work,
        error: null,
        scratch: null,
        steps: [...work.steps, { text: res.currentText, note: res.transformNote }],
        feedback: { type: 'accepted', note: res.transformNote, repaired },
        stats: { ...work.stats, validSteps: work.stats.validSteps + 1 }
      });
      return 'clear';
    }

    if (res.status === 'solved') {
      const repaired = saved.pendingRepair ? saved.pendingRepair.code : null;
      let next = recordValidStep(saved);
      next = recordSolved(next, problem);
      next = recordSession(next, {
        id: `session-${Date.now()}`,
        problemId: problem.id,
        title: problem.title,
        solved: true,
        invalidSteps: work.stats.invalidSteps,
        validSteps: work.stats.validSteps + 1,
        hints: work.stats.hints,
        codes: [...work.codes],
        startedAt: work.startedAt,
        endedAt: Date.now()
      });
      setSaved(next);
      leaveDemo();
      const nextPick = pickNextProblem(PROBLEMS, next, problem.id);
      setWork({
        ...work,
        error: null,
        scratch: null,
        steps: [...work.steps, { text: res.currentText, note: 'Isolated x.' }],
        solved: true,
        solvedLine: res.currentText,
        nextProblemId: nextPick ? nextPick.id : null,
        feedback: {
          type: 'accepted',
          note: res.transformNote === 'Isolated x.' ? 'x is alone, and its value checks out.' : res.transformNote,
          repaired
        },
        stats: { ...work.stats, validSteps: work.stats.validSteps + 1 }
      });
      return 'clear';
    }

    // Invalid step (includes the noop "same line again" case).
    const diag = res.diagnosis;
    const isNoop = diag.code === 'noop';
    if (!isNoop) {
      setSaved(recordInvalid(saved, diag, problem.id));
      leaveDemo();
    }
    const codes = !isNoop && !work.codes.includes(diag.code) ? [...work.codes, diag.code] : work.codes;
    setWork({
      ...work,
      error: null,
      scratch: { text: res.currentText, diagnosis: diag },
      codes,
      feedback: { type: 'diagnosis', diagnosis: diag, revealed: 0 },
      stats: isNoop ? work.stats : { ...work.stats, invalidSteps: work.stats.invalidSteps + 1 }
    });
    return 'clear';
  }

  function revealHint() {
    if (work.feedback.type !== 'diagnosis') return;
    const revealed = work.feedback.revealed || 0;
    if (revealed >= 3) return;
    setSaved(recordHint(saved, work.feedback.diagnosis.conceptId));
    leaveDemo();
    setWork({
      ...work,
      feedback: { ...work.feedback, revealed: revealed + 1 },
      stats: { ...work.stats, hints: work.stats.hints + 1 }
    });
  }

  function resetProgress() {
    setSaved(createFreshLearner());
    setViewDemo(false);
    setWork(makeWork(PROBLEMS[0].id));
  }

  function restartProblem() {
    setWork(makeWork(work.problemId));
  }

  return (
    <div className="app">
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header">
        <div className="shell header-inner">
          <a className="brand" href="#/workbench" aria-label="Unstuck, go to Workbench">
            unstuck<span className="brand-dot" aria-hidden="true">.</span>
          </a>
          <nav className="tabs" aria-label="Primary">
            {NAV.map((item) => (
              <a
                key={item.id}
                href={`#/${item.id}`}
                className={route === item.id ? 'tab active' : 'tab'}
                aria-current={route === item.id ? 'page' : undefined}
              >
                {item.label}
              </a>
            ))}
          </nav>
          <span className="privacy-pill">
            <i aria-hidden="true" />
            Saved in this browser
          </span>
        </div>
      </header>

      <main id="main" className="shell main" tabIndex={-1}>
        <ErrorBoundary key={route}>
        {route === 'workbench' && (
          <Workbench
            problem={problem}
            work={work}
            learner={saved}
            onStartProblem={startProblem}
            onSubmit={submitLine}
            onRevealHint={revealHint}
            onNextProblem={() => work.nextProblemId && startProblem(work.nextProblemId)}
            onRestart={restartProblem}
          />
        )}
        {route === 'mastery' && (
          <Mastery
            saved={saved}
            demo={demo}
            viewDemo={viewDemo}
            setViewDemo={setViewDemo}
            onPractice={startProblem}
            onReset={resetProgress}
            savedEmpty={savedEmpty}
          />
        )}
        {route === 'classroom' && <Classroom onPractice={startProblem} />}
        {route === 'evidence' && <Evidence />}
        </ErrorBoundary>
      </main>

      <footer className="site-footer">
        <div className="shell footer-inner">
          <p>
            <strong>Unstuck</strong> · Built for ConstructEd 2026 · Runs fully in your browser. No accounts. The app sends no learner data.
          </p>
          <p className="footer-links">
            <a href={REPO_URL} target="_blank" rel="noreferrer">Source on GitHub</a>
            <span aria-hidden="true">·</span>
            <a href="#/evidence">How it works</a>
          </p>
        </div>
      </footer>
    </div>
  );
}
