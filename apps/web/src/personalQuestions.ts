import {TrialSignals,selectedChannels,TRIAL_LIMIT_MS,type TrialSummary} from './trialSignals';
import type {Devices,ReferenceValues} from './liveReference';
export const PERSONAL_PROMPTS = [
  'Have you ever baked a cake from scratch?', 'Have you ever watched the sunrise outdoors?',
  'Have you ever learned to play a musical instrument?', 'Have you ever gone camping?',
  'Have you ever finished a book in one day?', 'Have you ever visited a museum?',
  'Have you ever tried ice skating?', 'Have you ever grown a plant from a seed?',
  'Have you ever taken a train trip?', 'Have you ever solved a puzzle with more than 500 pieces?',
  'Have you ever cooked a meal for friends?', 'Have you ever seen snow falling?',
  'Have you ever made something out of wood?', 'Have you ever tried learning another language?',
  'Have you ever been on a boat?', 'Have you ever written a poem?',
  'Have you ever played a board game for more than two hours?', 'Have you ever visited a botanical garden?',
  'Have you ever repaired a bicycle?', 'Have you ever watched a meteor shower?',
] as const;
export type AnswerLabel='truthful'|'changed'|'unsure';
export interface QuestionResult {question:number;label:AnswerLabel|'skipped';durationMs:number|null;channels:TrialSummary;probability:null}
export class PersonalQuestions {
  phase:'idle'|'ready'|'answer'|'review'|'complete'='idle';
  index=0;started=0;results:QuestionResult[]=[];pending:QuestionResult|null=null;
  private devices:Devices={camera:false,audio:false};
  private signals:TrialSignals|null=null;
  get prompt(){return PERSONAL_PROMPTS[this.index];}
  get counts(){return {truthful:this.results.filter(r=>r.label==='truthful').length,changed:this.results.filter(r=>r.label==='changed').length,unsure:this.results.filter(r=>r.label==='unsure').length,skipped:this.results.filter(r=>r.label==='skipped').length};}
  start(devices:Devices){
    if(!devices.camera&&!devices.audio)throw new Error('Start live devices first');
    this.clear();this.devices={...devices};this.phase='ready';
  }
  answer(now:number){
    if(this.phase!=='ready')throw new Error('No question ready');
    this.signals=new TrialSignals(now,selectedChannels(this.devices));this.started=now;this.phase='answer';
  }
  add(now:number,values:ReferenceValues){if(this.phase==='answer')this.signals?.add(now,values);}
  addLevel(now:number,db:number){if(this.phase==='answer')this.signals?.addLevel(now,db);}
  tick(now:number){if(this.phase==='answer'&&now-this.started>=TRIAL_LIMIT_MS)this.finish(this.started+TRIAL_LIMIT_MS);}
  finish(now:number){
    if(this.phase!=='answer'||!this.signals)throw new Error('No answer in progress');
    const summary=this.signals.finish(now);this.signals=null;
    this.pending={question:this.index,label:'unsure',durationMs:summary.durationMs,channels:summary.channels,probability:null};this.phase='review';
  }
  review(label:AnswerLabel){
    if(this.phase!=='review'||!this.pending)throw new Error('No answer to review');
    if(!['truthful','changed','unsure'].includes(label))throw new Error('Choose an answer label');
    this.results.push({...this.pending,label});this.pending=null;this.advance();
  }
  skip(){
    if(!['ready','answer','review'].includes(this.phase))throw new Error('No question to skip');
    this.signals=null;this.pending=null;
    this.results.push({question:this.index,label:'skipped',durationMs:null,channels:{},probability:null});this.advance();
  }
  private advance(){this.index++;this.phase=this.index===PERSONAL_PROMPTS.length?'complete':'ready';}
  clear(){this.phase='idle';this.index=0;this.started=0;this.results=[];this.pending=null;this.signals=null;this.devices={camera:false,audio:false};}
}
