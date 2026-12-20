import { REFERENCE_CHANNELS, type LiveReference, type ReferenceValues } from './liveReference';
interface Props {reference:LiveReference;progress:number;current:ReferenceValues;enabled:boolean;onStart:()=>void;onClear:()=>void}
export function ReferencePanel({reference,progress,current,enabled,onStart,onClear}:Props) {
  const collecting=reference.phase==='collecting';
  return <section className="reference-panel" aria-labelledby="reference-heading">
    <p className="eyebrow">PERSONAL SPEAKING REFERENCE / MEMORY ONLY</p>
    <h3 id="reference-heading">Compare with your own starting point.</h3>
    <p>Describe a familiar room at your usual pace for 15 seconds. Then keep speaking to compare like with like. This short reference is exploratory; changes do not indicate why your behavior changed.</p>
    <div className="device-actions"><button disabled={!enabled || collecting} onClick={onStart}>Collect 15-second reference</button><button disabled={reference.phase==='idle'} onClick={onClear}>{collecting ? 'Cancel reference' : 'Clear reference'}</button></div>
    {collecting && <><progress aria-label="Reference collection progress" max={1} value={progress}/><p role="status">Collecting reference · {Math.ceil(15*(1-progress))} seconds remaining</p></>}
    {reference.phase==='ready' && <p role="status">Reference ready. Each usable channel needs at least 80% coverage.</p>}
    {reference.phase==='unavailable' && <p role="status">Not enough usable data. Improve tracking or sound and collect another reference.</p>}
    {(reference.phase==='ready' || reference.phase==='unavailable') && <div className="table-wrap"><table>
      <caption>Current values compared with the 15-second reference median</caption>
      <thead><tr><th>Measurement</th><th>Reference</th><th>Now</th><th>Raw change</th><th>Valid slots</th></tr></thead>
      <tbody>{reference.channels.map(key=>{
        const meta=REFERENCE_CHANNELS[key],summary=reference.summaries[key]!;
        const value=current[key],valid=typeof value==='number' && Number.isFinite(value);
        const delta=valid && summary.median!==null ? value-summary.median : null;
        return <tr key={key}><th>{meta.label} ({meta.unit})</th><td>{summary.median===null ? 'Unavailable' : summary.median.toFixed(meta.digits)}</td><td>{valid ? value.toFixed(meta.digits) : 'Unavailable'}</td><td>{delta===null ? '—' : `${delta>=0 ? '+' : ''}${delta.toFixed(meta.digits)}`}</td><td>{summary.valid}/{summary.total} ({Math.round(summary.coverage*100)}%)</td></tr>;
      })}</tbody>
    </table></div>}
    <p>Samples use 100 ms slots. Missing data lowers coverage. Quiet or nonperiodic audio may leave pitch unavailable. Stop, tab hiding, eye recalibration, or prolonged loss of face tracking clears this reference.</p>
  </section>;
}
