import {useEffect,useState} from 'react';
import {PersonalQuestions,PERSONAL_PROMPTS,type AnswerLabel} from './personalQuestions';
import {REFERENCE_CHANNELS} from './liveReference';
interface Props {questions:PersonalQuestions;enabled:boolean;devices:{camera:boolean;audio:boolean};onChange:()=>void;onBegin:()=>void}
const labels={truthful:'Truthful',changed:'Deliberately changed',unsure:'Unsure',skipped:'Skipped'};
export function QuestionsPanel({questions:q,enabled,devices,onChange,onBegin}:Props){
  const [error,setError]=useState('');
  const act=(fn:()=>void)=>{try{fn();setError('');onChange();}catch(e){setError(e instanceof Error?e.message:'Could not complete action');}};
  useEffect(()=>{
    if(q.phase!=='answer')return;
    const timer=window.setInterval(()=>{q.tick(performance.now());onChange();},100);
    return ()=>clearInterval(timer);
  },[q,q.phase]);
  const counts=q.counts;
  return <section className="study-panel question-panel" aria-labelledby="questions-heading">
    <p className="eyebrow">PERSONAL QUESTIONS / LIVE PRACTICE</p><h3 id="questions-heading">Have you ever…?</h3>
    <p>Answer 20 everyday questions aloud. Choose for yourself when to change an answer, then privately label it afterward. You can skip any question. No recording or answer text is saved.</p>
    <div className="question-score"><span>Answer probability</span><strong>Not calibrated</strong><small>Facial and vocal changes do not establish whether your personal answer is true. Your labels below are self-reports, not model predictions.</small></div>
    {q.phase==='idle'?<button disabled={!enabled} onClick={()=>act(()=>{q.start(devices);onBegin();})}>Begin personal questions</button>:<>
      <div className="question-counts" aria-label="Self-reported answer counters"><span>Truthful: <strong>{counts.truthful}</strong></span><span>Changed: <strong>{counts.changed}</strong></span><span>Unsure: <strong>{counts.unsure}</strong></span><span>Skipped: <strong>{counts.skipped}</strong></span></div>
      {q.phase!=='complete'&&<p>Question {q.index+1} of {PERSONAL_PROMPTS.length}</p>}
      {['ready','answer'].includes(q.phase)&&<h4 className="personal-prompt">{q.prompt}</h4>}
      {q.phase==='ready'&&<><p>Answer yes or no, followed by a short sentence. Decide privately whether to answer truthfully or change it.</p><button className="primary" onClick={()=>act(()=>q.answer(performance.now()))}>Answer this question</button></>}
      {q.phase==='answer'&&<><p role="status">Answering · {Math.min(30,(performance.now()-q.started)/1000).toFixed(1)} / 30 seconds</p><p>Measurements are hidden while you answer.</p><button className="primary" onClick={()=>act(()=>q.finish(performance.now()))}>Finish personal answer</button></>}
      {q.phase==='review'&&q.pending&&<div className="personal-review">
        <h4>How did you answer?</h4><p>{q.prompt}</p><p>Only you supply this label. “Changed” means you deliberately altered the answer; use “Unsure” for uncertainty or a possible mistake.</p>
        <div className="device-actions">{(['truthful','changed','unsure'] as AnswerLabel[]).map(label=><button key={label} onClick={()=>act(()=>q.review(label))}>{labels[label]}</button>)}</div>
        <div className="table-wrap"><table><caption>Answer measurements · not truth evidence</caption><thead><tr><th>Channel</th><th>Median</th><th>Coverage</th></tr></thead><tbody>{Object.entries(q.pending.channels).map(([channel,s])=><tr key={channel}><th>{REFERENCE_CHANNELS[channel as keyof typeof REFERENCE_CHANNELS].label}</th><td>{s.median?.toFixed(3)??'Unavailable'}</td><td>{Math.round(s.coverage*100)}%</td></tr>)}</tbody></table></div>
      </div>}
      {q.phase==='complete'&&<p role="status">Personal questions complete. Your self-reported results are below.</p>}
      <div className="device-actions">{q.phase!=='complete'&&<button onClick={()=>act(()=>q.skip())}>Skip personal question</button>}<button onClick={()=>act(()=>q.clear())}>Clear personal questions</button></div>
      {q.results.length>0&&<div className="table-wrap"><table><caption>Question results · self-reported</caption><thead><tr><th>Question</th><th>Your label</th><th>Probability</th></tr></thead><tbody>{q.results.map(r=><tr key={r.question}><th>{PERSONAL_PROMPTS[r.question]}</th><td>{labels[r.label]}</td><td>{r.label==='skipped'?'Not assessed':'Not calibrated'}</td></tr>)}</tbody></table></div>}
      <p>Stop, Clear, or switching tabs erases this question run. These self-selected answers are separate from the controlled memory-game dataset.</p>
    </>}
    {error&&<p role="alert">{error}</p>}
  </section>;
}
