import {FRAME_MS,type SpeechTiming} from './speech';
import type {Word} from './transcriber';
const seconds=(ms:number)=>(ms/1000).toFixed(2);
/** Loudness outline of one answer with detected speech, words and the reviewer's first-word marker. */
export function SpeechTrace({levels,speech,words,firstWordMs,onPick}:{levels:(number|null)[];speech:SpeechTiming|null;words:Word[];firstWordMs:number|null;onPick:(ms:number)=>void}){
  if(!levels.length)return <p>Speech timing unavailable for this answer.</p>;
  const duration=levels.length*FRAME_MS,x=(ms:number)=>ms/duration*600;
  const bars=levels.map((db,i)=>db===null?'':`M${x(i*FRAME_MS).toFixed(1)} 48V${(48-Math.max(1,Math.min(44,(db+65)*.9))).toFixed(1)}`).join('');
  return <div className="speech-trace">
    <svg viewBox="0 0 600 50" preserveAspectRatio="none" role="img" aria-label="Loudness during the answer">
      <path d={bars} stroke="#c3acff" strokeWidth={Math.max(.6,600/levels.length*.8)}/>
      {speech?.onsetMs!=null&&<line x1={x(speech.onsetMs)} x2={x(speech.onsetMs)} y2="50" stroke="#76dfcf" strokeWidth="2" vectorEffect="non-scaling-stroke"/>}
      {firstWordMs!==null&&firstWordMs<=duration&&<line x1={x(firstWordMs)} x2={x(firstWordMs)} y2="50" stroke="#ffca88" strokeWidth="2" strokeDasharray="4 3" vectorEffect="non-scaling-stroke"/>}
    </svg>
    {speech&&(speech.onsetMs===null?<p>No speech detected.</p>:<p>Sound starts at {seconds(speech.onsetMs)} s{speech.startedEarly?' (already present at the start)':''} · {speech.pauseCount} pauses of 0.3 s or more, {seconds(speech.pauseMs)} s in total. {speech.onsetMs>0&&<button onClick={()=>onPick(speech.onsetMs!)}>Use as first word</button>}</p>)}
    {words.length>0&&<div className="word-chips" aria-label="Transcribed words; choose one to mark it as the first word">{words.map((w,i)=><button key={i} title={`${seconds(w.startMs)} s`} aria-pressed={firstWordMs!==null&&Math.abs(firstWordMs-w.startMs)<5} onClick={()=>onPick(w.startMs)}>{w.text}</button>)}</div>}
  </div>;
}
