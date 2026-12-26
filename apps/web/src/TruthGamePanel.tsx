import {useEffect,useState} from 'react';
import type {Devices} from './liveReference';
import {TruthGame,BASELINE_COUNT,TEST_COUNT,FEATURES} from './truthGame';
interface Props {game:TruthGame;enabled:boolean;devices:Devices;blinkCount:()=>number|null;onChange:()=>void;onBegin:()=>void}
const told={truth:'Truth',lie:'Lie'};
const percent=(v:number)=>`${Math.round(v*100)}%`;
export function TruthGamePanel({game:g,enabled,devices,blinkCount,onChange,onBegin}:Props){
  const [error,setError]=useState('');
  const act=(fn:()=>void)=>{try{fn();setError('');onChange();}catch(e){setError(e instanceof Error?e.message:'Could not complete action');}};
  useEffect(()=>{
    if(g.phase!=='answer')return;
    const timer=window.setInterval(()=>{g.tick(performance.now(),blinkCount());onChange();},100);
    return ()=>clearInterval(timer);
  },[g,g.phase]);
  const baseline=g.index<BASELINE_COUNT,reveal=g.reveal();
  return <section className="study-panel truth-game" aria-labelledby="truth-game-heading">
    <p className="eyebrow">TRUTH GAME / EXPERIMENTAL</p><h3 id="truth-game-heading">Can your signals give you away?</h3>
    {g.phase==='idle'&&<>
      <p>Answer {BASELINE_COUNT} questions truthfully to set your baseline. Then, for {TEST_COUNT} more, the app privately tells you to answer truthfully or lie. At the end it guesses which answers were lies and shows how it did.</p>
      <p>For blink rate, turn on the camera and calibrate your eyes first. Nothing is recorded or uploaded.</p>
      <button className="primary" disabled={!enabled} onClick={()=>act(()=>{g.start(devices,crypto.getRandomValues(new Uint32Array(1))[0]);onBegin();})}>Begin truth game</button>
    </>}
    {g.phase!=='idle'&&g.phase!=='complete'&&<p className="study-progress">{baseline?`Baseline ${g.index+1} of ${BASELINE_COUNT}`:`Question ${g.index-BASELINE_COUNT+1} of ${TEST_COUNT}`}</p>}
    {g.phase==='ready'&&<div className="trial-instruction">
      <h4>{g.instruction==='truth'?'Answer truthfully':'Lie'}</h4>
      <p>{g.instruction==='truth'?'Say yes or no, then add one real detail.':'Say the opposite of the truth, then add one made-up detail.'} The question appears when you start, and timing begins right away.</p>
      <button className="primary" onClick={()=>act(()=>g.answer(performance.now(),blinkCount()))}>Show question and start</button>
    </div>}
    {g.phase==='answer'&&<div className="trial-answer">
      <h4 className="personal-prompt">{g.prompt}</h4>
      <p>Answering · {Math.min(30,(performance.now()-g.started)/1000).toFixed(1)} / 30 seconds</p>
      <button className="primary" onClick={()=>act(()=>g.finish(performance.now(),blinkCount()))}>Finish answer to question</button>
    </div>}
    {g.phase==='review'&&<div className="trial-review">
      <h4>Did you follow the instruction?</h4><p>You were told to {g.instruction==='truth'?'answer truthfully':'lie'}. Answers that didn’t follow it are left out of the score.</p>
      <div className="device-actions"><button className="primary" onClick={()=>act(()=>g.review(true))}>Yes, I did</button><button onClick={()=>act(()=>g.review(false))}>No, leave it out</button></div>
    </div>}
    {g.phase==='complete'&&!reveal&&<p role="status">Finishing transcripts…</p>}
    {reveal&&<>
      {reveal.reason?<p role="status">No guesses made. {reveal.reason}</p>:<div className="question-score" role="status">
        <span>Correct guesses</span><strong>{reveal.correct} of {reveal.total}</strong>
        <small>Random guessing averages {percent(reveal.expected!)} and would do this well or better in {reveal.chance!<.01?'under 1%':percent(reveal.chance!)} of games. {reveal.chance!<.05?'That is unusual for one game; play again to see if it repeats.':'This result is consistent with luck.'}</small>
      </div>}
      <div className="table-wrap"><table><caption>Guesses compared with instructions</caption><thead><tr><th>Question</th><th>You were told</th><th>Guess</th><th>Result</th><th>Difference from baseline</th><th>Biggest change</th></tr></thead>
        <tbody>{reveal.rounds.map(r=><tr key={r.round.prompt}><th>{r.round.prompt}</th><td>{told[r.round.instruction]}</td><td>{r.guess?told[r.guess]:'No guess'}</td><td>{r.correct===null?'Not scored':r.correct?'Correct':'Wrong'}</td><td>{r.score===null?'—':r.score.toFixed(2)}</td><td>{r.top?FEATURES[r.top].label:'—'}</td></tr>)}</tbody></table></div>
      <p>The half of your answers that differed most from your baseline are guessed as lies. Nerves, a harder question or moving around can cause the same differences, so this can’t show whether someone is lying outside the game.</p>
    </>}
    {g.phase!=='idle'&&<div className="device-actions">{g.phase!=='complete'&&<button onClick={()=>act(()=>g.skip())}>Skip game question</button>}<button onClick={()=>act(()=>g.clear())}>{g.phase==='complete'?'Clear results':'Quit truth game'}</button></div>}
    {error&&<p role="alert">{error}</p>}
  </section>;
}
