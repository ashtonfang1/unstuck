import evalResults from '../data/eval-results.json';

const REFERENCES = [
  {
    id: 'ref-1',
    text: 'U.S. Department of Education, Institute of Education Sciences, National Center for Education Statistics. (2025). 2024 National Assessment of Educational Progress (NAEP) mathematics assessment.',
    href: 'https://www.nationsreportcard.gov/',
    link: 'nationsreportcard.gov'
  },
  {
    id: 'ref-2',
    text: 'VanLehn, K. (2011). The relative effectiveness of human tutoring, intelligent tutoring systems, and other tutoring systems. Educational Psychologist, 46(4), 197–221.',
    href: 'https://doi.org/10.1080/00461520.2011.611369',
    link: 'doi.org/10.1080/00461520.2011.611369'
  },
  {
    id: 'ref-3',
    text: 'Kulik, J. A., & Fletcher, J. D. (2016). Effectiveness of intelligent tutoring systems: A meta-analytic review. Review of Educational Research, 86(1), 42–78.',
    href: 'https://doi.org/10.3102/0034654315581420',
    link: 'doi.org/10.3102/0034654315581420'
  },
  {
    id: 'ref-4',
    text: 'Corbett, A. T., & Anderson, J. R. (1994). Knowledge tracing: Modeling the acquisition of procedural knowledge. User Modeling and User-Adapted Interaction, 4(4), 253–278.',
    href: 'https://doi.org/10.1007/BF01099821',
    link: 'doi.org/10.1007/BF01099821'
  }
];

export default function Evidence() {
  const r = evalResults;
  const total = r.total;
  const accuracyPct = Math.round(r.accuracy * 100);
  const date = typeof r.generatedAt === 'string' ? r.generatedAt.slice(0, 10) : '';

  return (
    <div className="page evidence-page">
      <header className="page-head">
        <p className="eyebrow">Evidence</p>
        <h1>Show the work behind the work.</h1>
        <p className="lede">
          Unstuck makes a specific claim: it can name the idea that broke in a wrong algebra step
          and answer with a question instead of a solution. Here is what we tested, what we did
          not test, and the research that shaped the design.
        </p>
      </header>

      <section className="card eval-card" aria-label="Diagnosis engine evaluation">
        <div className="card-head-row">
          <div>
            <h2 className="card-title">Diagnosis engine evaluation</h2>
            <p className="card-sub">Offline harness: <code>npm run eval</code> · last run {date}</p>
          </div>
          <span className="chip tone-good">All curated cases matched</span>
        </div>

        <div className="stat-strip stat-strip-inline">
          <div className="stat-card">
            <span className="stat-num">{total}</span>
            <span className="stat-label">Curated attempts</span>
          </div>
          <div className="stat-card">
            <span className="stat-num">{accuracyPct}%</span>
            <span className="stat-label">Match on curated set</span>
          </div>
          <div className="stat-card">
            <span className="stat-num">{r.classes}</span>
            <span className="stat-label">Outcome classes</span>
          </div>
          <div className="stat-card">
            <span className="stat-num">{r.macroF1.toFixed(3)}</span>
            <span className="stat-label">Macro F1</span>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table eval-table">
            <thead>
              <tr>
                <th scope="col">Outcome class</th>
                <th scope="col">What it means</th>
                <th scope="col">Cases</th>
                <th scope="col">Precision</th>
                <th scope="col">Recall</th>
                <th scope="col">F1</th>
              </tr>
            </thead>
            <tbody>
              {r.perClass.map((p) => (
                <tr key={p.code}>
                  <th scope="row"><code>{p.code}</code></th>
                  <td>{p.label}</td>
                  <td>{p.support}</td>
                  <td>{p.precision.toFixed(2)}</td>
                  <td>{p.recall.toFixed(2)}</td>
                  <td>{p.f1.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="eval-note">
          <p>
            <strong>What this is.</strong> A regression check on {total} single-step attempts across
            the eight problem-bank equations. Each case was written by hand with an expected label.
            The set covers accepted steps, solved lines, repeated lines, nine named misconception
            codes, and the general fallback.
          </p>
          <p>
            <strong>What this is not.</strong> A blind benchmark or a measure of learning gains. The
            cases were written alongside the engine’s misconception library, so a perfect score
            means the rules behave as designed. It does not show accuracy on unseen student work.
            The next step would be a study with real students and independent labeling.
          </p>
        </div>
      </section>

      <section className="section-block" aria-label="Why step-level feedback">
        <h2 className="section-title">Why step-level feedback</h2>
        <div className="why-grid">
          <article className="card why-card">
            <p className="why-stat">28%</p>
            <h3>of U.S. 8th graders were at or above NAEP Proficient in math in 2024.</h3>
            <p>
              Nearly 40% scored below NAEP Basic. A student who gets an algebra problem wrong
              usually sees “incorrect” or the full worked solution. Neither says which idea broke
              or leaves thinking left to do.<sup><a href="#ref-1">1</a></sup>
            </p>
          </article>
          <article className="card why-card">
            <p className="why-stat">0.76 SD</p>
            <h3>average gain for step-based tutoring systems.</h3>
            <p>
              In VanLehn’s review of 54 comparisons, intelligent tutoring systems averaged 0.58 SD
              overall, and step-based tutors reached 0.76 SD, close to the human tutoring benchmark
              near 0.79 SD. Feedback at each step is the ingredient Unstuck copies.<sup><a href="#ref-2">2</a></sup><sup><a href="#ref-3">3</a></sup>
            </p>
          </article>
          <article className="card why-card">
            <p className="why-stat">1 question</p>
            <h3>instead of the next line.</h3>
            <p>
              The coach says what changed, asks one targeted question, and offers a three-level
              hint ladder: nudge, clue, then a worked micro-example with different numbers. The
              student still does the thinking. A correct step after a slip counts as a repair,
              the kind of evidence Bayesian Knowledge Tracing has modeled since 1994.<sup><a href="#ref-4">4</a></sup>
            </p>
          </article>
        </div>
      </section>

      <section className="section-block" aria-label="Architecture">
        <h2 className="section-title">How a line travels through Unstuck</h2>
        <ol className="flow">
          <li className="flow-step">
            <span className="flow-num">1</span>
            <h3>Type one line</h3>
            <p>The student enters only the next line of the solution, with a forgiving parser and an on-screen math keypad.</p>
          </li>
          <li className="flow-step">
            <span className="flow-num">2</span>
            <h3>Exact math</h3>
            <p>A recursive-descent parser builds a linear polynomial with exact fractions. Two equations are equivalent only when their solution sets match.</p>
          </li>
          <li className="flow-step">
            <span className="flow-num">3</span>
            <h3>Misconception matcher</h3>
            <p>Buggy-rule candidates are generated for distribution, signs, balance, inverse operations, like terms, and fractions. A fallback describes what changed when nothing matches.</p>
          </li>
          <li className="flow-step">
            <span className="flow-num">4</span>
            <h3>Socratic coach</h3>
            <p>What changed, one question, then three optional hints ending in a micro-example with different numbers. Never the next line.</p>
          </li>
        </ol>
        <div className="card flow-tail">
          <p>
            <strong>From one line to a learner model.</strong> Each diagnosis also carries a concept
            tag. A solved problem counts as one correct observation for its skills, and a correct
            step after a slip counts as a repair. Those observations update six Bayesian mastery
            estimates, which drive the next-problem pick, the Mastery map, and the Classroom view.
          </p>
          <ul className="tech-chips">
            <li>No backend</li>
            <li>No accounts</li>
            <li>No API keys</li>
            <li>App code sends no learner data</li>
            <li>State in localStorage</li>
          </ul>
        </div>
      </section>

      <section className="section-block" aria-label="Limitations">
        <h2 className="section-title">What we know is missing</h2>
        <div className="card limits-card">
          <ul className="limits-list">
            <li>
              <strong>Linear equations only.</strong> One variable, rational coefficients.
              Quadratics and variables in denominators return a clear out-of-scope message instead
              of a guess.
            </li>
            <li>
              <strong>The evaluation set is curated, not natural.</strong> {total} hand-written
              attempts show the rules work as designed. Real student work is messier and would
              surface new slips. No real students were studied here, and we make no claim of
              measured learning gains.
            </li>
            <li>
              <strong>Unusual wrong steps get a general explanation.</strong> When no buggy-rule
              candidate matches, the coach says which side changed and asks the student to check
              it. That is honest, but less specific than a named misconception.
            </li>
            <li>
              <strong>BKT parameters are hand-set.</strong> Priors, learning, guess, and slip
              values were chosen for sane behavior, not fitted to a dataset. The estimates are a
              model, not a grade.
            </li>
            <li>
              <strong>The class dashboard is simulated.</strong> Twenty-eight students are
              generated with a fixed seed to show how diagnosis codes roll up. No real student
              data is collected or transmitted.
            </li>
          </ul>
        </div>
      </section>

      <section className="section-block" aria-label="References">
        <h2 className="section-title">References</h2>
        <ol className="refs">
          {REFERENCES.map((ref) => (
            <li key={ref.id} id={ref.id}>
              {ref.text}{' '}
              <a href={ref.href} target="_blank" rel="noreferrer">{ref.link}</a>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
