import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import one from '../../../fixtures/trial-1.json';
import two from '../../../fixtures/trial-2.json';
import three from '../../../fixtures/trial-3.json';
import { parseTrial, summarize, signalPath, type Trial } from './model';
import './style.css';
import { Studio } from './Studio';
const trials = [one, two, three].map(parseTrial);
const names = ['Recall', 'Pause', 'Occlusion'];
const seconds = (ms: number) => (ms / 1000).toFixed(2);
function TrialPicker({selected, onSelect}: {selected: number; onSelect: (i: number) => void}) {
  return <nav aria-label="Trial selection">{names.map((name, i) => <button key={name} aria-pressed={selected === i} onClick={() => onSelect(i)}><span>0{i + 1}</span>{name}<small>12 seconds</small></button>)}</nav>;
}
function ExportButton({trial}: {trial: Trial}) {
  return <button onClick={() => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(trial, null, 2)], {type: 'application/json'}));
    const link = document.createElement('a'); link.href = url; link.download = 'parallax-synthetic-trial.json'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }}>Export JSON ↗</button>;
}
function SignalLane({trial, channel, index}: {trial: Trial; channel: number; index: number}) {
  const value = trial.rows[index][channel];
  const values = trial.rows.map(row => row[channel]);
  return <div className={`lane channel-${channel}`}>
    <div>{trial.labels[channel]}<small>{trial.units[channel]}</small></div>
    <svg viewBox="0 0 800 56" preserveAspectRatio="none" role="img" aria-label={`${trial.labels[channel]} trace; gaps mean unavailable. Full values in data table.`}>
      <defs><pattern id={`gap-${channel}`} width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 8L8 0" stroke="#354651" strokeWidth="1"/></pattern></defs>
      {values.map((v, i) => v === null && <rect key={i} x={Math.max(0, (i - 0.5) / (values.length - 1) * 800)} width={800 / (values.length - 1)} height="56" fill={`url(#gap-${channel})`}/>)}
      <path d="M0 28H800" stroke="#253a47"/>
      <path d={signalPath(values)} fill="none" stroke="currentColor" strokeWidth="1.7" vectorEffect="non-scaling-stroke"/>
      <line x1={index / (values.length - 1) * 800} x2={index / (values.length - 1) * 800} y2="56" stroke="#edf5f8"/>
    </svg>
    <output>{value === null ? 'Unavailable' : value.toFixed(channel === 4 ? 0 : 2)}</output>
  </div>;
}
function EvidenceCard({title, value, detail, onClick}: {title: string; value: string; detail: string; onClick?: () => void}) {
  const content = <><span>{title}</span><strong>{value}</strong><small>{detail}</small></>;
  return onClick ? <button className="evidence" onClick={onClick}>{content}</button> : <section className="evidence">{content}</section>;
}
function ReplayClock({index, length, step, playing, onSeek, onToggle}: {index: number; length: number; step: number; playing: boolean; onSeek: (i: number) => void; onToggle: () => void}) {
  return <div className="clock"><button className="primary" onClick={onToggle}>{playing ? 'Ⅱ Pause' : '▷ Play'}</button><label>Replay time<input aria-label="Replay time" type="range" min="0" max={length - 1} value={index} onChange={e => onSeek(Number(e.target.value))}/></label><output>{seconds(index * step)} <small>/ {seconds((length - 1) * step)} s</small></output></div>;
}
function App() {
  const [selected, setSelected] = useState(1), [imported, setImported] = useState<Trial | null>(null);
  const [index, setIndex] = useState(0), [playing, setPlaying] = useState(false), [error, setError] = useState('');
  const trial = imported ?? trials[selected], stats = summarize(trial);
  const seek = (i: number) => {setPlaying(false); setIndex(Math.max(0, Math.min(trial.rows.length - 1, i)));};
  const firstWord = () => seek(Math.round(trial.onset_ms / trial.step_ms));
  useEffect(() => {
    if (!playing) return;
    const start = performance.now(), initial = index;
    const timer = window.setInterval(() => {
      const next = initial + Math.floor((performance.now() - start) / trial.step_ms);
      setIndex(Math.min(next, trial.rows.length - 1));
      if (next >= trial.rows.length - 1) setPlaying(false);
    }, 30);
    const pause = () => {if (document.hidden) setPlaying(false);};
    document.addEventListener('visibilitychange', pause);
    return () => {clearInterval(timer); document.removeEventListener('visibilitychange', pause);};
  }, [playing, trial]);
  return <main onKeyDown={e => {
    if (!(e.target as HTMLElement).closest('#replay-lab') || (e.target as HTMLElement).closest('button,input,select,textarea,a,summary')) return;
    if (e.key === ' ') {e.preventDefault(); setPlaying(v => !v);}
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {e.preventDefault(); seek(index + (e.key === 'ArrowRight' ? 1 : -1));}
  }} tabIndex={0}>
    <header><a href="#live" className="brand">◈ <b>PARALLAX</b><span> / INTERVIEW LAB</span></a><span className="badge">● LOCAL · EXPERIMENTAL</span></header>
    <Studio/>
    <details id="replay-lab" className="replay-lab"><summary>Explore synthetic replay examples</summary>
    <div className="intro"><div><p className="eyebrow">OBSERVE. REPLAY. UNDERSTAND.</p><h1>Inside an answer<span>.</span></h1><p>Seven synchronized traces. One shared timeline.<br/>Explore what changed, and the evidence behind it.</p></div><div className="session"><span>DEMO SESSION / 001</span><strong>Fictional participant</strong><small>3 answers · 5 practice responses</small></div></div>
    <TrialPicker selected={imported ? -1 : selected} onSelect={i => {setPlaying(false); setImported(null); setSelected(i); setIndex(0); setError('');}}/>
    <article id="replay" tabIndex={0}><div className="question"><div><p className="eyebrow">{imported ? 'IMPORTED TRIAL' : `QUESTION 0${selected + 1}`} <span> / LINKED REPLAY</span></p><h2>{trial.question}</h2></div><ExportButton trial={trial}/></div>
      <blockquote>“{trial.answer}”<small>Illustrative transcript · word alignment unavailable</small></blockquote>
      <div className="lane-heading"><span>OBSERVATION / UNIT</span><span>TIME FROM QUESTION END</span><span>AT CURSOR</span></div>
      {trial.labels.map((label, channel) => <SignalLane key={label} trial={trial} channel={channel} index={index}/>)}
      <ReplayClock index={index} length={trial.rows.length} step={trial.step_ms} playing={playing} onSeek={seek} onToggle={() => {if (index === trial.rows.length - 1) setIndex(0); setPlaying(v => !v);}}/>
      <div className="replay-help"><span>Focus the panel: Space to play · ← → to step</span><button onClick={firstWord}>First word ↗</button></div>
    </article>
    <aside><EvidenceCard title="First word" value={`${seconds(trial.onset_ms)} s`} detail="From question end · click to seek" onClick={firstWord}/><EvidenceCard title="Practice median" value={`${seconds(stats.practice)} s`} detail={`${stats.delta >= 0 ? '+' : ''}${seconds(stats.delta)} s difference · ${trial.practice_ms.length} answers`}/><EvidenceCard title="Face coverage" value={`${Math.round(stats.coverage[0] * 100)}%`} detail="Available samples · iris channel"/><EvidenceCard title="Filled pauses" value={String(stats.fillers)} detail='“Um” matches in illustrative transcript'/></aside>
    <div className="notes"><p><b>Read the gaps.</b> Hatching means a sample is unavailable; it is never treated as zero. EW, MW and SW mean eye, mouth and shoulder widths. Each lane uses its own scale.</p><p>These traces are simulated. Timing or movement cannot establish whether an answer is truthful. No recording or model inference is active.</p></div>
    <details><summary>Inspect source data <span> · {trial.rows.length} samples</span></summary><div className="table-wrap"><table><caption>Synthetic observations at {trial.step_ms} ms intervals</caption><thead><tr><th>Time (s)</th>{trial.labels.map((l, i) => <th key={l}>{l} ({trial.units[i]})</th>)}</tr></thead><tbody>{trial.rows.map((row, i) => <tr key={i}><th>{seconds(i * trial.step_ms)}</th>{row.map((v, c) => <td key={c}>{v === null ? 'Unavailable' : v.toFixed(3)}</td>)}</tr>)}</tbody></table></div></details>
    <footer><label className="import">Import synthetic JSON <input type="file" accept=".json,application/json" onChange={async e => {
      const file = e.target.files?.[0]; if (!file) return;
      try {if (file.size > 5_000_000) throw new Error('File exceeds 5 MB'); const next = parseTrial(JSON.parse(await file.text())); setPlaying(false); setIndex(0); setImported(next); setError('');} catch (err) {setError(err instanceof Error ? err.message : 'Import failed');}
      e.target.value = '';
    }}/></label><span>PARALLAX / REPLAY STUDIO · v0.1</span></footer>{error && <p role="alert">Import failed: {error}</p>}
    </details>
  </main>;
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
