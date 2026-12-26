import {useEffect,useRef,useState} from 'react';
import {matchBlinks} from './faceGeometry';
const CUES=10,EVERY_MS=3000,LEAD_MS=2000;
/** Compares detected blinks with timed cues so misses are measured instead of guessed. */
export function BlinkCheck({ready,blinkTimes,onRunning}:{ready:boolean;blinkTimes:()=>number[];onRunning:(running:boolean)=>void}){
  const [run,setRun]=useState<{cues:number[];seen:number}|null>(null),[result,setResult]=useState<ReturnType<typeof matchBlinks>|null>(null);
  const [now,setNow]=useState(0),running=useRef(onRunning);running.current=onRunning;
  useEffect(()=>{if(!ready){setRun(null);setResult(null);}},[ready]);
  useEffect(()=>{
    if(!run)return;
    running.current(true);
    const timer=window.setInterval(()=>{
      const t=performance.now();setNow(t);
      if(t>=run.cues[CUES-1]+EVERY_MS){setResult(matchBlinks(run.cues,blinkTimes().filter(b=>b>=run.cues[0])));setRun(null);}
    },50);
    return ()=>{clearInterval(timer);running.current(false);};
  },[run]);
  const start=()=>{const t=performance.now();setResult(null);setNow(t);setRun({cues:Array.from({length:CUES},(_,i)=>t+LEAD_MS+i*EVERY_MS),seen:0});};
  const count=run?run.cues.filter(c=>c<=now).length:0,cue=run&&count>0&&now-run.cues[count-1]<700;
  return <div className="blink-check">
    <p>Check the blink counter: blink once, normally, each time you see “Blink”. Try not to blink in between. It takes 30 seconds.</p>
    <div className="device-actions">{run?<button onClick={()=>setRun(null)}>Cancel blink check</button>:<button disabled={!ready} onClick={start}>Check blink accuracy</button>}</div>
    {run&&<p className={`blink-cue ${cue?'now':''}`} role="status">{cue?'Blink':count?`${count} of ${CUES}`:'Get ready'}</p>}
    {result&&<p role="status">Caught {result.hits} of {result.cues} blinks. {result.missed} missed, {result.extra} extra (blinks between cues count as extra).</p>}
  </div>;
}
