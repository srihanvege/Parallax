/**
 * Truth game: truthful baseline answers, then privately assigned truths and lies.
 * Guesses rank how far each answer sits from this session's baseline. No trained model.
 */
import {PERSONAL_PROMPTS} from './personalQuestions';
import {random,shuffle} from './liveStudy';
import {TrialSignals,analyzeTranscript,selectedChannels,TRIAL_LIMIT_MS} from './trialSignals';
import type {Devices,ReferenceValues} from './liveReference';
import type {Transcript} from './transcriber';
export const BASELINE_COUNT=5,TEST_COUNT=14;
const MIN_BASELINE=4,MIN_ASSESSED=6,MIN_BLINK_MS=5000,MIN_SPEAKING_MS=1500,MAX_DISTANCE=5;
export type Told='truth'|'lie';
export interface Round {prompt:string;instruction:Told;baseline:boolean}
/** `resolution` is the smallest baseline spread (MAD) treated as meaningful. */
export const FEATURES={
  onsetMs:{label:'pause before speaking',resolution:25},
  durationMs:{label:'answer length',resolution:100},
  pauseShare:{label:'time spent pausing',resolution:.01},
  speechRate:{label:'speaking rate',resolution:3},
  blinksPerMin:{label:'blink rate',resolution:1},
  eyeOpenness:{label:'eye openness',resolution:.002},
  browRaise:{label:'brow height',resolution:.001},
  wristSpeed:{label:'wrist movement',resolution:.01},
  mouthMovement:{label:'mouth movement',resolution:.002},
  pitchHz:{label:'voice pitch',resolution:1},
  levelDb:{label:'voice level',resolution:.25},
} as const;
export type Feature=keyof typeof FEATURES;
export type Features=Record<Feature,number|null>;
export interface GameResult {round:Round;features:Features|null;followed:boolean}
export interface Score {score:number|null;top:Feature|null}
export interface RevealedRound extends Score {round:Round;guess:Told|null;correct:boolean|null}
export interface Reveal {rounds:RevealedRound[];correct:number;total:number;expected:number|null;chance:number|null;reason:string|null}
const median=(values:number[])=>{
  const s=[...values].sort((a,b)=>a-b),m=Math.floor(s.length/2);
  return s.length%2?s[m]:(s[m-1]+s[m])/2;
};
/** Mean capped robust distance from baseline. Takes measurements only, never the assigned instructions. */
export function scoreAnswers(baseline:Features[],answers:Features[]):Score[]{
  const references=(Object.keys(FEATURES) as Feature[]).flatMap(key=>{
    const values=baseline.map(b=>b[key]).filter((v):v is number=>v!==null);
    if(values.length<MIN_BASELINE)return [];
    const center=median(values),mad=median(values.map(v=>Math.abs(v-center)));
    return mad<FEATURES[key].resolution?[]:[{key,center,scale:1.4826*mad}];
  });
  return answers.map(answer=>{
    const distances=references.flatMap(({key,center,scale})=>{
      const value=answer[key];
      return value===null?[]:[{key,distance:Math.min(MAX_DISTANCE,Math.abs(value-center)/scale)}];
    });
    if(!distances.length)return {score:null,top:null};
    return {score:distances.reduce((sum,d)=>sum+d.distance,0)/distances.length,
      top:distances.reduce((a,b)=>b.distance>a.distance?b:a).key};
  });
}
function choose(n:number,k:number){
  if(k<0||k>n)return 0;
  let value=1;for(let i=1;i<=k;i++)value=value*(n-k+i)/i;return value;
}
/** Exact probability that randomly placing `guessedLies` guesses scores at least `correct`. */
export function chanceOfAtLeast(correct:number,total:number,lies:number,guessedLies:number){
  let sum=0;
  for(let hits=0;hits<=Math.min(lies,guessedLies);hits++){
    if(2*hits+total-lies-guessedLies>=correct)sum+=choose(lies,hits)*choose(total-lies,guessedLies-hits);
  }
  return sum/choose(total,guessedLies);
}
export class TruthGame {
  phase:'idle'|'ready'|'answer'|'review'|'complete'='idle';
  plan:Round[]=[];index=0;started=0;results:GameResult[]=[];pending:{features:Features}|null=null;
  /** Question numbers whose transcripts are still being prepared; the reveal waits for them. */
  readonly transcribing=new Set<number>();
  private devices:Devices={camera:false,audio:false};
  private speakingMs=new Map<number,number|null>();
  private signals:TrialSignals|null=null;
  private blinksAtStart:number|null=null;
  /** Hidden until the answer clock starts, so nobody can prepare before being measured. */
  get prompt(){return this.phase==='answer'||this.phase==='review'?this.plan[this.index].prompt:null;}
  get instruction(){return this.plan[this.index]?.instruction??null;}
  start(devices:Devices,seed:number){
    if(!devices.camera&&!devices.audio)throw new Error('Start live devices first');
    if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw new Error('Invalid game seed');
    this.clear();this.devices={...devices};
    const rng=random(seed),prompts=shuffle([...PERSONAL_PROMPTS],rng);
    const told=shuffle(Array.from({length:TEST_COUNT},(_,i):Told=>i<TEST_COUNT/2?'truth':'lie'),rng);
    this.plan=[...Array.from({length:BASELINE_COUNT},():Told=>'truth'),...told]
      .map((instruction,i)=>({prompt:prompts[i],instruction,baseline:i<BASELINE_COUNT}));
    this.phase='ready';
  }
  answer(now:number,blinks:number|null){
    if(this.phase!=='ready')throw new Error('No question ready');
    this.signals=new TrialSignals(now,selectedChannels(this.devices));
    this.started=now;this.blinksAtStart=blinks;this.phase='answer';
  }
  add(now:number,values:ReferenceValues){if(this.phase==='answer')this.signals?.add(now,values);}
  addLevel(now:number,db:number){if(this.phase==='answer')this.signals?.addLevel(now,db);}
  /** Speaking rate uses time spent speaking, so pauses are not counted twice. */
  setTranscript(index:number,transcript:Transcript|null){
    if(!this.transcribing.delete(index)||!transcript)return;
    const speaking=this.speakingMs.get(index),features=index===this.index?this.pending?.features:this.results[index]?.features;
    const words=analyzeTranscript(transcript.text,30000).words;
    if(features&&speaking&&speaking>=MIN_SPEAKING_MS&&words>=4)features.speechRate=words*60000/speaking;
  }
  tick(now:number,blinks:number|null){if(this.phase==='answer'&&now-this.started>=TRIAL_LIMIT_MS)this.finish(this.started+TRIAL_LIMIT_MS,blinks);}
  finish(now:number,blinks:number|null){
    if(this.phase!=='answer'||!this.signals)throw new Error('No answer in progress');
    const {durationMs,firstPeriodicMs,speech,channels:c}=this.signals.finish(now);this.signals=null;
    const left=c.leftEAR?.median??null,right=c.rightEAR?.median??null;
    const eyeOpenness=left===null||right===null?null:(left+right)/2;
    // A lower final count means calibration restarted mid-answer.
    const blinked=blinks===null||this.blinksAtStart===null||blinks<this.blinksAtStart?null:blinks-this.blinksAtStart;
    const spoken=speech&&speech.speakingMs>0?speech.speakingMs+speech.pauseMs:0;
    this.speakingMs.set(this.index,speech?.speakingMs??null);
    this.pending={features:{onsetMs:speech?(speech.startedEarly?null:speech.onsetMs):firstPeriodicMs,durationMs,eyeOpenness,
      pauseShare:spoken>=MIN_SPEAKING_MS?speech!.pauseMs/spoken:null,speechRate:null,
      browRaise:c.browRaise?.median??null,wristSpeed:c.wristSpeed?.median??null,
      blinksPerMin:blinked===null||eyeOpenness===null||durationMs<MIN_BLINK_MS?null:blinked*60000/durationMs,
      mouthMovement:c.mouthGap?.iqr??null,pitchHz:c.pitchHz?.median??null,levelDb:c.levelDb?.median??null}};
    this.phase='review';
  }
  review(followed:boolean){
    if(this.phase!=='review'||!this.pending)throw new Error('No answer to review');
    this.results.push({round:this.plan[this.index],features:this.pending.features,followed});this.advance();
  }
  skip(){
    if(!['ready','answer','review'].includes(this.phase))throw new Error('No question to skip');
    this.results.push({round:this.plan[this.index],features:null,followed:false});this.advance();
  }
  private usable(baseline:boolean){return this.results.filter(r=>r.round.baseline===baseline&&r.followed&&r.features!==null);}
  private advance(){
    this.signals=null;this.pending=null;this.index++;
    const noBaseline=this.index===BASELINE_COUNT&&this.usable(true).length<MIN_BASELINE;
    this.phase=noBaseline||this.index===this.plan.length?'complete':'ready';
  }
  /** Null until every question and transcript is finished. */
  reveal():Reveal|null{
    if(this.phase!=='complete'||this.transcribing.size)return null;
    const answers=this.usable(false);
    const scores=scoreAnswers(this.usable(true).map(r=>r.features!),answers.map(r=>r.features!));
    const ranked=answers.map((result,i)=>({result,...scores[i]})).filter(a=>a.score!==null).sort((a,b)=>b.score!-a.score!);
    const reason=this.usable(true).length<MIN_BASELINE?`At least ${MIN_BASELINE} usable baseline answers are needed.`
      :ranked.length<MIN_ASSESSED?`Only ${ranked.length} answers could be compared with your baseline; at least ${MIN_ASSESSED} are needed.`:null;
    const total=reason?0:ranked.length,guessedLies=Math.floor(total/2);
    const flagged=new Set(ranked.slice(0,guessedLies).map(a=>a.result));
    const assessed=new Map(ranked.map(a=>[a.result,a]));
    const rounds=this.results.filter(r=>!r.round.baseline).map((result):RevealedRound=>{
      const a=assessed.get(result),guess:Told|null=!a||reason?null:flagged.has(result)?'lie':'truth';
      return {round:result.round,score:a?.score??null,top:a?.top??null,guess,correct:guess===null?null:guess===result.round.instruction};
    });
    const correct=rounds.filter(r=>r.correct).length,lies=rounds.filter(r=>r.guess!==null&&r.round.instruction==='lie').length;
    return {rounds,correct,total,reason,
      expected:total?(guessedLies*lies+(total-guessedLies)*(total-lies))/(total*total):null,
      chance:total?chanceOfAtLeast(correct,total,lies,guessedLies):null};
  }
  clear(){this.phase='idle';this.plan=[];this.index=0;this.started=0;this.results=[];this.pending=null;this.signals=null;this.blinksAtStart=null;this.transcribing.clear();this.speakingMs.clear();this.devices={camera:false,audio:false};}
}
