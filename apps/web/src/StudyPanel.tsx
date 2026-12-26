import {useEffect,useState} from 'react';
import {LiveStudy,type Review} from './liveStudy';
import {REFERENCE_CHANNELS,type Devices} from './liveReference';
import {SpeechTrace} from './SpeechTrace';
interface Props{study:LiveStudy;active:boolean;enabled:boolean;transcribing:boolean;devices:Devices;onChange:()=>void;onBegin:()=>void}
const newCode=()=>`p-${crypto.randomUUID().slice(0,8)}`;
export function StudyPanel({study,active,enabled,transcribing,devices,onChange,onBegin}:Props){
  const [participant,setParticipant]=useState(newCode),[seed,setSeed]=useState('20261221'),[cohort,setCohort]=useState(0);
  const [transcript,setTranscript]=useState(''),[firstWord,setFirstWord]=useState('');
  const [compliance,setCompliance]=useState<Review['compliance']>('unsure'),[factualMatch,setFactualMatch]=useState<Review['factualMatch']>('unsure');
  const [exportConsent,setExportConsent]=useState(false),[series,setSeries]=useState(false),[error,setError]=useState('');
  const act=(action:()=>void)=>{try{action();setError('');onChange();}catch(e){setError(e instanceof Error?e.message:'Could not complete action');}};
  const clearReview=()=>{setTranscript('');setFirstWord('');setCompliance('unsure');setFactualMatch('unsure');};
  useEffect(()=>{
    if(!active){clearReview();setExportConsent(false);setSeries(false);setError('');setParticipant(newCode());return;}
    const timer=window.setInterval(()=>{if(study.phase==='scene'||study.phase==='answer'){study.tick(performance.now());onChange();}},100);
    return ()=>clearInterval(timer);
  },[study,active]);
  // Fill in the automatic transcript unless the reviewer has already typed something.
  const heard=study.automatic;
  useEffect(()=>{if(heard?.text)setTranscript(current=>current||heard.text);},[heard]);
  const trial=study.current;
  const download=()=>act(()=>{
    const data=study.export(exportConsent,series);const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download=`parallax-${study.participant}-numeric.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  return <section className="study-panel" id="guided-trials" aria-labelledby="study-heading">
    <p className="eyebrow">GUIDED LIVE TEST / MEMORY GAME</p><h3 id="study-heading">Try controlled answers.</h3>
    <p>Five practice answers, then 24 balanced trials. Look at a scene, hide it, and follow the assigned recall or invented-detail instruction. Measurements stay in memory and there is no truth verdict here.</p>
    {study.phase==='idle'&&<div className="study-setup">
      <label>Participant code<input value={participant} maxLength={40} onChange={e=>setParticipant(e.target.value)}/></label>
      <label>Randomization seed<input value={seed} type="number" min="0" max="4294967295" onChange={e=>setSeed(e.target.value)}/></label>
      <label>Counterbalance group<select value={cohort} onChange={e=>setCohort(Number(e.target.value))}>{[0,1,2,3].map(v=><option key={v} value={v}>{v+1}</option>)}</select></label>
      <button disabled={!enabled} onClick={()=>act(()=>{study.start(Number(seed),cohort,participant,devices,performance.now());clearReview();setExportConsent(false);onBegin();})}>Begin guided test</button>
      <p>Use the same code for the same participant across exports. Rotate groups between participants; this does not create independent people or an unbiased final test set.</p>
    </div>}
    {study.phase!=='idle'&&<>
      <p className="study-progress">{trial?.practice?'Practice':'Study'} · {Math.min(study.index+1,study.plan.length)} / {study.plan.length} · {study.results.length} reviewed or skipped</p>
      {study.phase==='scene'&&trial&&<>
        <p role="status">Remember the scene · {Math.max(0,Math.ceil((5000-(performance.now()-study.sceneStarted))/1000))} seconds</p>
        <div className="memory-grid" role="img" aria-label={`Memory scene: ${trial.scene.map(i=>`${i.name}, row ${Math.floor(i.cell/3)+1}, column ${i.cell%3+1}`).join('; ')}`}>
          {Array.from({length:9},(_,cell)=>{const item=trial.scene.find(i=>i.cell===cell);return <div key={cell}>{item&&<><span aria-hidden="true">{item.symbol}</span><small>{item.name}</small></>}</div>;})}
        </div>
      </>}
      {study.phase==='instruction'&&trial&&<div className="trial-instruction">
        <p role="status">Scene hidden. {trial.instruction==='recall'?'Recall the location accurately. If unsure, say so.':'Invent a different location for the target object.'}</p>
        <h4>{trial.prompt}</h4><p>Press Start answer when ready. Timing is relative to that button, not an automatically detected question boundary.</p>
        <button className="primary" onClick={()=>act(()=>study.startAnswer(performance.now()))}>Start answer</button>
      </div>}
      {study.phase==='answer'&&trial&&<div className="trial-answer">
        <h4>{trial.prompt}</h4><p role="status">Answer in progress · {Math.min(30,(performance.now()-study.answerStarted)/1000).toFixed(1)} / 30 seconds</p>
        <p>Live measurements are hidden while answering to reduce feedback effects.</p>
        <div className="device-actions"><button onClick={()=>setFirstWord(((performance.now()-study.answerStarted)/1000).toFixed(2))}>Mark first word now</button><button className="primary" onClick={()=>act(()=>study.finish(performance.now()))}>Finish answer</button></div>
      </div>}
      {study.phase==='review'&&study.pending&&trial&&<div className="trial-review">
        <h4>Review this answer</h4><p>Scene reference: {trial.expected}</p>
        <p>Answer interval: {(study.pending.durationMs/1000).toFixed(2)} s.</p>
        <SpeechTrace levels={study.pending.levels} speech={study.pending.speech} words={heard?.words??[]} firstWordMs={firstWord===''?null:Number(firstWord)*1000} onPick={ms=>setFirstWord((ms/1000).toFixed(2))}/>
        <div className="study-setup">
          <label>Instruction compliance<select value={compliance} onChange={e=>setCompliance(e.target.value as Review['compliance'])}><option value="unsure">Unsure</option><option value="followed">Followed instruction</option><option value="not-followed">Did not follow</option></select></label>
          <label>Factual match<select value={factualMatch} onChange={e=>setFactualMatch(e.target.value as Review['factualMatch'])}><option value="unsure">Unsure</option><option value="matches">Matches the scene</option><option value="differs">Differs from the scene</option></select></label>
          <label>Reviewed first word (seconds, optional)<input type="number" min="0" max={study.pending.durationMs/1000} step="0.01" value={firstWord} onChange={e=>setFirstWord(e.target.value)}/></label>
        </div>
        <label className="transcript-label">English transcript (optional){transcribing&&!heard?' · transcribing…':''}<textarea value={transcript} maxLength={2000} onChange={e=>setTranscript(e.target.value)} placeholder="Type what was said, or leave empty."/></label>
        <p>Correct any mistakes; automatic transcripts often leave out “um” and “uh”. Only word counts can be exported, and the text is erased on Stop or Clear. Factual mismatch is not a label for intent.</p>
        <div className="table-wrap"><table><caption>Current answer measurements</caption><thead><tr><th>Channel</th><th>Median</th><th>Valid slots</th></tr></thead><tbody>{Object.entries(study.pending.channels).map(([key,value])=><tr key={key}><th>{REFERENCE_CHANNELS[key as keyof typeof REFERENCE_CHANNELS].label}</th><td>{value.median?.toFixed(3)??'Unavailable'}</td><td>{value.valid}/{value.total} ({Math.round(value.coverage*100)}%)</td></tr>)}</tbody></table></div>
        <button className="primary" onClick={()=>act(()=>{study.accept({compliance,factualMatch,transcript,firstWordMs:firstWord===''?null:Number(firstWord)*1000},performance.now());clearReview();})}>Accept review and continue</button>
      </div>}
      {study.phase==='break'&&<><p role="status">Halfway through the study trials. Take a break; devices remain active until you stop them.</p><button onClick={()=>act(()=>study.resume(performance.now()))}>Continue after break</button></>}
      {study.phase==='complete'&&<p role="status">Guided test complete. Review the export choice below before stopping, which clears all results.</p>}
      <div className="device-actions">
        {['scene','instruction','answer','review'].includes(study.phase)&&<button onClick={()=>act(()=>{study.skip(performance.now());clearReview();})}>Skip this trial</button>}
        <button onClick={()=>act(()=>{study.clear();clearReview();setExportConsent(false);})}>Clear guided test</button>
      </div>
      {study.results.length>0&&<div className="study-export">
        <label><input type="checkbox" checked={exportConsent} onChange={e=>setExportConsent(e.target.checked)}/> Allow downloading numeric research data and separate trial assignments</label>
        <label><input type="checkbox" checked={series} onChange={e=>setSeries(e.target.checked)}/> Also include measurements every 0.1 seconds, for timing-based models (more identifying)</label>
        <p>No media or transcript text. Downloaded files remain on your computer after Stop. Keep these files private; movement and voice measurements may still be identifying.</p>
        <button disabled={!exportConsent} onClick={download}>Download numeric research JSON</button>
      </div>}
    </>}
    {error&&<p role="alert">{error}</p>}
  </section>;
}
