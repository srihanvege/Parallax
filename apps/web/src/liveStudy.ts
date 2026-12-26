import { TrialSignals,TRIAL_LIMIT_MS,TRIAL_STEP_MS,selectedChannels,analyzeTranscript,type TrialData,type TranscriptMetrics } from './trialSignals';
import type { Transcript } from './transcriber';
import type { Devices,ReferenceValues } from './liveReference';
export type Instruction='recall'|'invent';
export type Difficulty='easy'|'hard';
export interface SceneItem {name:string;symbol:string;cell:number}
export interface StudyTrial {id:string;family:string;practice:boolean;instruction:Instruction;difficulty:Difficulty;scene:SceneItem[];prompt:string;expected:string}
export interface Review {compliance:'followed'|'not-followed'|'unsure';factualMatch:'matches'|'differs'|'unsure';transcript:string;firstWordMs:number|null}
export type TranscriptSource='none'|'manual'|'automatic'|'automatic-edited';
export interface StudyResult extends TrialData {id:string;skipped:boolean;transcriptSource:TranscriptSource;review:Review|null;language:TranscriptMetrics|null}
export function random(seed:number){let state=seed>>>0;return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};}
export function shuffle<T>(values:T[],rng:()=>number){const copy=[...values];for(let i=copy.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]];}return copy;}
export function makeStudyPlan(seed:number,cohort:number):StudyTrial[] {
  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff||!Number.isInteger(cohort)||cohort<0||cohort>3)throw new Error('Invalid study seed or counterbalance group');
  const rng=random(seed),objects=[['blue circle','●'],['red triangle','▲'],['yellow star','★'],['green square','■']];
  const scene=(n:number,practice:boolean):StudyTrial=>{
    const cell=(n+cohort)%4,instruction:Instruction=practice?'recall':cell<2?'recall':'invent';
    const difficulty:Difficulty=practice?'easy':cell%2===0?'easy':'hard';
    const [name,symbol]=objects[(practice?n:Math.floor(n/4))%objects.length];
    const neighbors=[{cell:3,relation:'left'},{cell:5,relation:'right'},{cell:1,relation:'above'},{cell:7,relation:'below'}];
    const chosen=neighbors[Math.floor(rng()*neighbors.length)];
    const items:SceneItem[]=[{name:'cup',symbol:'☕',cell:4},{name,symbol,cell:chosen.cell}];
    const free=shuffle([0,1,2,3,5,6,7,8].filter(c=>c!==chosen.cell),rng);
    const distractions=[['key','⚿'],['card','▤'],['purple diamond','◆'],['orange ring','○'],['black cross','✚']];
    for(let i=0;i<(difficulty==='hard'?5:1);i++)items.push({name:distractions[i][0],symbol:distractions[i][1],cell:free[i]});
    return {id:`${practice?'practice':'trial'}-${n+1}`,family:`${practice?'practice':'scene'}-${String(n).padStart(2,'0')}`,practice,instruction,difficulty,scene:items,prompt:`Where was the ${name} relative to the cup? Answer in a full sentence.`,expected:`The ${name} was ${chosen.relation==='left'||chosen.relation==='right'?`${chosen.relation} of`:chosen.relation} the cup.`};
  };
  const practice=Array.from({length:5},(_,i)=>scene(i,true));
  const trials=Array.from({length:24},(_,i)=>scene(i,false));
  // Each four-trial block contains all cells. Cohort rotates assignment across scene families.
  return [...practice,...Array.from({length:6},(_,block)=>shuffle(trials.slice(block*4,block*4+4),rng)).flat()];
}
export class LiveStudy {
  phase:'idle'|'scene'|'instruction'|'answer'|'review'|'break'|'complete'='idle';
  plan:StudyTrial[]=[];results:StudyResult[]=[];index=0;seed=0;cohort=0;participant='';
  sceneStarted=0;answerStarted=0;session='';pending:StudyResult|null=null;
  private signals:TrialSignals|null=null;
  private devices:Devices={camera:false,audio:false};
  /** Local transcription for the answer under review; the reviewer may correct it. */
  automatic:Transcript|null=null;
  get current(){return this.plan[this.index];}
  start(seed:number,cohort:number,participant:string,devices:Devices,now:number){
    if(!/^[a-zA-Z0-9_-]{3,40}$/.test(participant))throw new Error('Use a participant code of 3–40 letters, numbers, underscores or hyphens');
    if(!devices.camera&&!devices.audio)throw new Error('Start live devices first');
    if(!Number.isFinite(now)||now<0)throw new Error('Invalid clock');
    const plan=makeStudyPlan(seed,cohort);this.clear();this.plan=plan;this.seed=seed;this.cohort=cohort;this.participant=participant;this.session=crypto.randomUUID();this.devices={...devices};this.phase='scene';this.sceneStarted=now;
  }
  tick(now:number){
    if(this.phase==='scene'&&now-this.sceneStarted>=5000)this.phase='instruction';
    if(this.phase==='answer'&&now-this.answerStarted>=TRIAL_LIMIT_MS)this.finish(this.answerStarted+TRIAL_LIMIT_MS);
  }
  startAnswer(now:number){
    if(this.phase!=='instruction'||!Number.isFinite(now)||now<this.sceneStarted+5000)throw new Error('Read the instruction after viewing the scene');
    this.answerStarted=now;this.signals=new TrialSignals(now,selectedChannels(this.devices));this.phase='answer';
  }
  add(now:number,values:ReferenceValues){if(this.phase==='answer')this.signals?.add(now,values);}
  addLevel(now:number,db:number){if(this.phase==='answer')this.signals?.addLevel(now,db);}
  setTranscript(index:number,transcript:Transcript){if(this.phase==='review'&&index===this.index)this.automatic=transcript;}
  finish(now:number){
    if(this.phase!=='answer'||!this.signals)throw new Error('No answer in progress');
    const data=this.signals.finish(now);this.signals=null;
    this.automatic=null;
    this.pending={id:this.current.id,skipped:false,...data,transcriptSource:'none',review:null,language:null};this.phase='review';
  }
  accept(review:Review,now:number){
    if(this.phase!=='review'||!this.pending)throw new Error('No answer to review');
    if(!['followed','not-followed','unsure'].includes(review.compliance)||!['matches','differs','unsure'].includes(review.factualMatch))throw new Error('Review every answer');
    if(review.firstWordMs!==null&&(!Number.isFinite(review.firstWordMs)||review.firstWordMs<0||review.firstWordMs>this.pending.durationMs))throw new Error('First word must fall within the answer interval');
    const language=review.transcript.trim()?analyzeTranscript(review.transcript,this.pending.durationMs):null;
    const text=review.transcript.trim(),heard=this.automatic?.text??'';
    const transcriptSource:TranscriptSource=!text?'none':!heard?'manual':text===heard?'automatic':'automatic-edited';
    this.results.push({...this.pending,transcriptSource,review:{...review},language});this.pending=null;this.automatic=null;this.advance(now);
  }
  skip(now:number){
    if(!['scene','instruction','answer','review'].includes(this.phase))throw new Error('No trial to skip');
    this.signals=null;this.pending=null;this.automatic=null;
    this.results.push({id:this.current.id,skipped:true,transcriptSource:'none',durationMs:0,firstPeriodicMs:null,channels:{},speech:null,levels:[],series:{},review:null,language:null});this.advance(now);
  }
  private advance(now:number){
    this.index++;
    if(this.index>=this.plan.length){this.phase='complete';return;}
    if(this.index===17){this.phase='break';return;}
    this.phase='scene';this.sceneStarted=now;
  }
  resume(now:number){if(this.phase!=='break')throw new Error('No break in progress');this.phase='scene';this.sceneStarted=now;}
  /** `includeSeries` adds 100 ms measurement sequences for temporal models. */
  export(consented:boolean,includeSeries=false){
    if(!consented)throw new Error('Numeric research export requires your explicit consent');
    if(!this.results.length)throw new Error('Review at least one trial before exporting');
    const features=this.results.map(result=>{
      const trial=this.plan.find(t=>t.id===result.id)!;
      const values:Record<string,number|null>={duration_ms:result.skipped?null:result.durationMs,first_periodic_ms:result.firstPeriodicMs,manual_latency_ms:result.review?.firstWordMs??null,word_count:result.language?.words??null,filler_count:result.language?.fillers.length??null,repetition_count:result.language?.repetitions??null,words_per_minute:result.language?.wordsPerMinute??null,
        speech_onset_ms:result.speech?.startedEarly?null:result.speech?.onsetMs??null,speaking_ms:result.speech?.speakingMs??null,pause_count:result.speech?.pauseCount??null,pause_total_ms:result.speech?.pauseMs??null,longest_pause_ms:result.speech?.longestPauseMs??null};
      for(const channel of selectedChannels({camera:true,audio:true,body:true})){
        const summary=result.channels[channel];values[`${channel}_median`]=summary?.median??null;values[`${channel}_iqr`]=summary?.iqr??null;values[`${channel}_coverage`]=summary?.coverage??null;
      }
      return {trial_id:result.id,participant:this.participant,scene_family:trial.family,practice:trial.practice,skipped:result.skipped,features:values,...(includeSeries&&!result.skipped?{series:{step_ms:TRIAL_STEP_MS,channels:Object.fromEntries(Object.entries(result.series).map(([key,row])=>[key,row!.map(v=>v===null?null:Number(v.toPrecision(5)))]))}}:{})};
    });
    const assignments=this.results.map(result=>{
      const trial=this.plan.find(t=>t.id===result.id)!;
      return {trial_id:result.id,instruction:trial.instruction,difficulty:trial.difficulty,compliance:result.review?.compliance??'unsure',factual_match:result.review?.factualMatch??'unsure',transcript_source:result.transcriptSource};
    });
    return {schema:1,source:'live-unvalidated',protocol:'memory-grid-v2',session:this.session,seed:this.seed,cohort:this.cohort,complete:this.phase==='complete',model:'mediapipe-face-landmarker-v1+pose-lite-v1+whisper-tiny.en-q8',features,assignments};
  }
  clear(){this.phase='idle';this.plan=[];this.results=[];this.pending=null;this.signals=null;this.automatic=null;this.index=0;this.seed=0;this.cohort=0;this.participant='';this.session='';this.sceneStarted=0;this.answerStarted=0;this.devices={camera:false,audio:false};}
}
