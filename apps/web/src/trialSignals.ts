import { REFERENCE_CHANNELS, type ReferenceChannel, type ReferenceValues } from './liveReference';
export const TRIAL_LIMIT_MS=30000, TRIAL_STEP_MS=100;
export interface ChannelSummary {median:number|null;iqr:number|null;coverage:number;valid:number;total:number}
export type TrialSummary=Partial<Record<ReferenceChannel,ChannelSummary>>;
function quantile(sorted:number[],q:number) {
  const p=(sorted.length-1)*q,lo=Math.floor(p),fraction=p-lo;
  return sorted[lo]+(sorted[Math.min(lo+1,sorted.length-1)]-sorted[lo])*fraction;
}
export class TrialSignals {
  private samples:Partial<Record<ReferenceChannel,Map<number,{time:number;value:number|null}>>>={};
  private firstPeriodic:number|null=null;
  private periodicStart:number|null=null;
  private previousAudio:number|null=null;
  /** Speech is unvoiced much of the time; `minVoiced` accepts pitch by voiced sample count instead of coverage. */
  constructor(readonly started:number,readonly channels:ReferenceChannel[],readonly minVoiced:number|null=null) {
    if(!Number.isFinite(started)||started<0)throw new Error('Invalid trial start');
    for(const channel of channels)this.samples[channel]=new Map();
  }
  add(time:number,values:ReferenceValues) {
    if(!Number.isFinite(time)||time<this.started||time>=this.started+TRIAL_LIMIT_MS)return;
    const slot=Math.floor((time-this.started)/TRIAL_STEP_MS);
    for(const channel of this.channels) {
      if(!(channel in values))continue;
      const previous=this.samples[channel]!.get(slot);
      if(previous&&time<=previous.time)continue;
      const value=values[channel];
      this.samples[channel]!.set(slot,{time,value:typeof value==='number'&&Number.isFinite(value)?value:null});
    }
    if('pitchHz' in values&&this.channels.includes('pitchHz')&&this.firstPeriodic===null) {
      if(this.previousAudio!==null&&time<=this.previousAudio)return;
      if(this.previousAudio!==null&&time-this.previousAudio>250)this.periodicStart=null;
      this.previousAudio=time;
      if(typeof values.pitchHz==='number'&&Number.isFinite(values.pitchHz)) {
        this.periodicStart??=time;
        if(time-this.periodicStart>=120)this.firstPeriodic=this.periodicStart-this.started;
      } else this.periodicStart=null;
    }
  }
  finish(time:number):{durationMs:number;firstPeriodicMs:number|null;channels:TrialSummary} {
    if(!Number.isFinite(time)||time<=this.started)throw new Error('Answer must have positive duration');
    const durationMs=Math.min(time-this.started,TRIAL_LIMIT_MS),total=Math.ceil(durationMs/TRIAL_STEP_MS);
    const channels:TrialSummary={};
    for(const channel of this.channels) {
      const values=[...this.samples[channel]!.values()].filter(s=>s.time<this.started+durationMs&&s.value!==null).map(s=>s.value!).sort((a,b)=>a-b);
      const coverage=values.length/total;
      const usable=total>=10&&(channel==='pitchHz'&&this.minVoiced!==null?values.length>=this.minVoiced:coverage>=.8);
      channels[channel]={median:usable?quantile(values,.5):null,iqr:usable?quantile(values,.75)-quantile(values,.25):null,coverage,valid:values.length,total};
    }
    this.samples={};
    return {durationMs,firstPeriodicMs:this.firstPeriodic!==null&&this.firstPeriodic<durationMs?this.firstPeriodic:null,channels};
  }
}
export function selectedChannels(devices:{camera:boolean;audio:boolean}):ReferenceChannel[] {
  return (Object.keys(REFERENCE_CHANNELS) as ReferenceChannel[]).filter(key=>devices[REFERENCE_CHANNELS[key].device]);
}
export interface TranscriptMetrics {words:number;fillers:{text:string;start:number;end:number}[];repetitions:number;wordsPerMinute:number|null}
export function analyzeTranscript(text:string,durationMs:number):TranscriptMetrics {
  if(text.length>2000)throw new Error('Transcript limit is 2000 characters');
  const tokens=[...text.matchAll(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)];
  const fillers=tokens.filter(t=>/^(um|uh)$/i.test(t[0])).map(t=>({text:t[0],start:t.index!,end:t.index!+t[0].length}));
  const repetitions=tokens.slice(1).filter((t,i)=>t[0].toLowerCase()===tokens[i][0].toLowerCase()).length;
  return {words:tokens.length,fillers,repetitions,wordsPerMinute:durationMs>=5000&&tokens.length>=5?tokens.length*60000/durationMs:null};
}
