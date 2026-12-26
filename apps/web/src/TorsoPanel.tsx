import {TORSO_CHECK_MS,type TorsoCheck,type TorsoReason} from './chestMotion';
const reasons:Record<TorsoReason,string>={speech:'There was sound during the check. Stay quiet and try again.','too-short':'The check ended early.',
  'missing-data':'The torso or background could not be followed for long enough. A patterned top and a detailed background help.',
  'gross-motion':'You moved too much. Sit still and try again.','patches-disagree':'The left and right sides moved differently, so this is not a clean torso signal.','not-periodic':'No steady rhythm stood out.'};
export function TorsoPanel({check,enabled,microphone,onStart,onClear}:{check:TorsoCheck;enabled:boolean;microphone:boolean;onStart:()=>void;onClear:()=>void}){
  const trace=check.result?.trace??[],values=trace.map(p=>p.value),low=Math.min(...values),span=Math.max(1,Math.max(...values)-low),first=trace[0]?.time??0;
  const path=trace.map((p,i)=>`${i&&p.time-trace[i-1].time<=500?'L':'M'}${((p.time-first)/TORSO_CHECK_MS*600).toFixed(1)} ${(52-(p.value-low)/span*48).toFixed(1)}`).join('');
  return <section className="reference-panel torso-panel" aria-labelledby="torso-heading">
    <p className="eyebrow">QUIET TORSO CHECK / EXPERIMENTAL</p><h3 id="torso-heading">See small torso movement while you sit still.</h3>
    <p>Sit still and quiet for {TORSO_CHECK_MS/1000} seconds with your shoulders in frame. The app follows small patches on your top and one on the background. {microphone?'':'Turn on the microphone too if you want speech during the check to be caught.'}</p>
    <div className="device-actions"><button disabled={!enabled||check.phase==='collecting'} onClick={onStart}>Start quiet torso check</button><button disabled={check.phase==='idle'} onClick={onClear}>{check.phase==='collecting'?'Cancel torso check':'Clear torso check'}</button></div>
    {check.phase==='collecting'&&<p role="status">Tracking · {Math.max(0,Math.ceil((TORSO_CHECK_MS-(performance.now()-check.started))/1000))} seconds left</p>}
    {check.result&&<>
      <p role="status">{check.result.reason?reasons[check.result.reason]:'Both sides moved together in a steady rhythm.'}{check.result.rangePx!==null&&` Vertical range: ${check.result.rangePx.toFixed(1)} px.`}</p>
      {trace.length>1&&<svg className="torso-trace" viewBox="0 0 600 56" preserveAspectRatio="none" role="img" aria-label="Vertical torso movement in pixels over the check"><path d={path} fill="none" stroke="#ffca88" strokeWidth="1.5" vectorEffect="non-scaling-stroke"/></svg>}
      <p>No breathing rate is shown, because this hasn’t been checked against a breathing sensor. A flat or missing trace doesn’t mean someone held their breath.</p>
    </>}
  </section>;
}
