import { useMemo, useState } from 'react';
import { CONCEPTS, conceptName } from '../engine/curriculum.js';
import { buildClassroom } from '../engine/classroom.js';
import { misconceptionLabel } from '../engine/diagnose.js';
import { prettify } from '../engine/parser.js';
import { CONCEPT_SHORT, practiceSetForCodes, pct } from '../lib/ui.js';

const STATUS_TONE = { 'On track': 'good', Watch: 'mid', 'Needs support': 'low' };

function heatColor(value, max) {
  const t = max > 0 ? value / max : 0;
  const from = [243, 236, 223];
  const to = [47, 111, 94];
  const c = from.map((v, i) => Math.round(v + (to[i] - v) * t));
  return {
    background: `rgb(${c[0]}, ${c[1]}, ${c[2]})`,
    color: t > 0.52 ? '#fffdf8' : 'var(--ink)'
  };
}

export default function Classroom({ onPractice }) {
  const classroom = useMemo(() => buildClassroom(), []);
  const [selectedCode, setSelectedCode] = useState(null);
  const [copyMsg, setCopyMsg] = useState('');

  const top = classroom.codeTotals.slice(0, 6);
  const maxCount = top[0]?.count || 1;
  const selected = selectedCode ? classroom.codeTotals.find((c) => c.code === selectedCode) : null;
  const roster = classroom.students
    .filter((s) => !selectedCode || (s.counts[selectedCode] || 0) > 0)
    .slice()
    .sort((a, b) => a.avgMastery - b.avgMastery || a.name.localeCompare(b.name));

  const set = practiceSetForCodes(classroom.topMisconceptions.map((m) => m.code));
  const maxCell = Math.max(
    1,
    ...classroom.matrix.flatMap((row) => CONCEPTS.map((c) => row.cells[c.id] || 0))
  );
  const { totals } = classroom;

  async function copySet() {
    const lines = [
      'Unstuck practice set (sample class)',
      `Target skills: ${set.targetConcepts.map((cid) => conceptName(cid)).join(', ')}`,
      ...set.problems.map((p, i) => `${i + 1}. ${prettify(p.equation)}  (${p.title})`)
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopyMsg('Copied to clipboard.');
    } catch {
      setCopyMsg('Clipboard is blocked here. Select the list below to copy it.');
    }
    window.setTimeout(() => setCopyMsg(''), 3200);
  }

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">Classroom view</p>
        <h1>See the pattern behind the scores.</h1>
        <p className="lede">
          Every diagnosis carries a concept tag. Roll those codes up and a teacher sees which idea
          is tripping the class, not just who missed question seven.
        </p>
      </header>

      <div className="notice notice-amber" role="note">
        <strong>Sample class.</strong> Twenty-eight simulated students, generated in your browser
        with a fixed seed. No real student data is collected or shown, and your own practice data
        is kept separate.
      </div>

      <section className="stat-strip" aria-label="Sample class summary">
        <div className="stat-card">
          <span className="stat-num">{totals.students}</span>
          <span className="stat-label">Simulated students</span>
        </div>
        <div className="stat-card">
          <span className="stat-num">{totals.totalIncidents}</span>
          <span className="stat-label">Misconceptions logged</span>
        </div>
        <div className="stat-card">
          <span className="stat-num">{pct(totals.repairRate)}%</span>
          <span className="stat-label">Repaired after feedback</span>
          <span className="stat-note">{totals.totalRepairs} of {totals.totalIncidents} slips</span>
        </div>
        <div className="stat-card">
          <span className="stat-num">{pct(totals.avgMastery)}%</span>
          <span className="stat-label">Average mastery</span>
          <span className="stat-note">across six concepts</span>
        </div>
      </section>

      <section className="card top-card" aria-label="Top misconceptions">
        <div className="card-head-row">
          <div>
            <h2 className="card-title">Top misconceptions</h2>
            <p className="card-sub">Select one to filter the roster. Counts are diagnosis codes recorded across the class.</p>
          </div>
          {selectedCode && (
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setSelectedCode(null)}>
              Show all students
            </button>
          )}
        </div>
        <ol className="mis-list">
          {top.map((m, i) => {
            const active = selectedCode === m.code;
            const width = Math.max(6, Math.round((m.count / maxCount) * 100));
            return (
              <li key={m.code}>
                <button
                  type="button"
                  className={`mis-row${active ? ' active' : ''}`}
                  aria-pressed={active}
                  onClick={() => setSelectedCode(active ? null : m.code)}
                >
                  <span className="mis-rank">{i + 1}</span>
                  <span className="mis-main">
                    <span className="mis-top">
                      <span className="mis-label">{m.label}</span>
                      <span className="mis-concept">{CONCEPT_SHORT[m.conceptId] || conceptName(m.conceptId)}</span>
                    </span>
                    <span className="mis-bar" aria-hidden="true">
                      <span style={{ width: `${width}%` }} />
                    </span>
                  </span>
                  <span className="mis-count">
                    <strong>{m.count}</strong>
                    <span>{m.students} student{m.students === 1 ? '' : 's'}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="card heat-card" aria-label="Misconception heatmap">
        <h2 className="card-title">Where misconceptions cluster</h2>
        <p className="card-sub">
          Students who show each misconception and are still below 60% mastery in each concept.
        </p>
        <div className="table-wrap">
          <table className="heatmap">
            <thead>
              <tr>
                <th scope="col">Misconception</th>
                {CONCEPTS.map((c) => (
                  <th key={c.id} scope="col">{CONCEPT_SHORT[c.id]}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {classroom.matrix.map((row) => (
                <tr key={row.code}>
                  <th scope="row">{row.label}</th>
                  {CONCEPTS.map((c) => {
                    const v = row.cells[c.id] || 0;
                    return (
                      <td
                        key={c.id}
                        style={heatColor(v, maxCell)}
                        title={`${row.label} and ${c.name}: ${v} student${v === 1 ? '' : 's'}`}
                      >
                        {v === 0 ? <span className="heat-zero">·</span> : v}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="heat-legend" aria-hidden="true">
          <span>Fewer students</span>
          <span className="heat-scale" />
          <span>More students</span>
        </div>
      </section>

      <section className="card set-card" aria-label="Practice set">
        <div className="set-head">
          <div>
            <h2 className="card-title">A practice set for this class</h2>
            <p className="card-sub">Three problems that target the most common slips. Copy the set for a lesson plan, or open one here.</p>
          </div>
          <button type="button" className="btn btn-soft" onClick={copySet}>Copy practice set</button>
        </div>
        <div className="chip-row set-targets">
          <span className="skills-label">Target skills</span>
          {set.targetConcepts.map((cid) => (
            <span key={cid} className="skill-chip">{conceptName(cid)}</span>
          ))}
        </div>
        <ol className="set-list">
          {set.problems.map((p, i) => (
            <li key={p.id} className="set-row">
              <span className="set-num">{i + 1}</span>
              <span className="set-eq">{prettify(p.equation)}</span>
              <span className="set-info">
                <strong>{p.title}</strong>
                <span>{p.tag}</span>
              </span>
              <button type="button" className="btn btn-ghost btn-small" onClick={() => onPractice(p.id)}>
                Open in Workbench
              </button>
            </li>
          ))}
        </ol>
        {copyMsg && <p className="copy-msg" role="status">{copyMsg}</p>}
      </section>

      <section className="card roster-card" aria-label="Class roster">
        <div className="card-head-row">
          <div>
            <h2 className="card-title">Roster</h2>
            <p className="card-sub">
              {selected ? (
                <>Showing {roster.length} student{roster.length === 1 ? '' : 's'} with “{selected.label}”.</>
              ) : (
                <>All {classroom.students.length} students, lowest estimated mastery first.</>
              )}
            </p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table roster">
            <thead>
              <tr>
                <th scope="col">Student</th>
                <th scope="col">Mastery</th>
                <th scope="col">Top misconception</th>
                <th scope="col">Slips</th>
                <th scope="col">Repaired</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {roster.map((s) => (
                <tr key={s.id}>
                  <th scope="row">{s.name}</th>
                  <td>
                    <span className="mastery-cell">
                      <span className="mini-bar" aria-hidden="true">
                        <span style={{ width: `${pct(s.avgMastery)}%` }} />
                      </span>
                      {pct(s.avgMastery)}%
                    </span>
                  </td>
                  <td>
                    {s.topCode ? (
                      <span className="table-mis">
                        {misconceptionLabel(s.topCode)}
                        {s.counts[s.topCode] ? <em>{s.counts[s.topCode]}</em> : null}
                      </span>
                    ) : (
                      <span className="muted">None logged</span>
                    )}
                  </td>
                  <td>{s.incidents}</td>
                  <td>{s.repairs} of {s.incidents}</td>
                  <td>
                    <span className={`chip tone-${STATUS_TONE[s.status] || 'none'}`}>{s.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
