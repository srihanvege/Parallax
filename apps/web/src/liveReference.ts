/** Session-only descriptive reference; no classification or probability. */
export const REFERENCE_CHANNELS = {
  leftEAR:{label:'Left eye openness',unit:'ratio',digits:3,device:'camera'},
  rightEAR:{label:'Right eye openness',unit:'ratio',digits:3,device:'camera'},
  mouthGap:{label:'Mouth opening',unit:'mouth widths',digits:3,device:'camera'},
  pitchHz:{label:'Periodic pitch',unit:'Hz',digits:1,device:'audio'},
  levelDb:{label:'Input level',unit:'dBFS',digits:1,device:'audio'},
} as const;
export type ReferenceChannel = keyof typeof REFERENCE_CHANNELS;
export type ReferenceValues = Partial<Record<ReferenceChannel,number | null>>;
export interface ReferenceSummary {median:number | null;valid:number;total:number;coverage:number}
export const REFERENCE_DURATION=15000;
const INTERVAL=100, SLOT_COUNT=REFERENCE_DURATION/INTERVAL;
export class LiveReference {
  phase:'idle' | 'collecting' | 'ready' | 'unavailable'='idle';
  started=0;
  channels:ReferenceChannel[]=[];
  summaries:Partial<Record<ReferenceChannel,ReferenceSummary>>={};
  private slots:Partial<Record<ReferenceChannel,{time:number;value:number|null}[]>>={};
  start(time:number,devices:{camera:boolean;audio:boolean}) {
    if (!Number.isFinite(time) || time<0) throw new Error('Invalid reference clock');
    this.clear();
    this.channels=(Object.keys(REFERENCE_CHANNELS) as ReferenceChannel[]).filter(key=>devices[REFERENCE_CHANNELS[key].device]);
    if (!this.channels.length) throw new Error('Enable a device before collecting a reference');
    this.started=time;this.phase='collecting';
    for (const key of this.channels) this.slots[key]=Array.from({length:SLOT_COUNT},()=>({time:-Infinity,value:null}));
  }
  add(time:number,values:ReferenceValues) {
    if (this.phase!=='collecting' || !Number.isFinite(time) || time<this.started || time>=this.started+REFERENCE_DURATION) return;
    const slot=Math.floor((time-this.started)/INTERVAL);
    for (const key of this.channels) {
      if (!(key in values)) continue;
      const sample=this.slots[key]![slot];
      if (time<=sample.time) continue;
      const value=values[key];sample.time=time;
      sample.value=typeof value==='number' && Number.isFinite(value) ? value : null;
    }
  }
  finish(time:number) {
    if (this.phase!=='collecting' || !Number.isFinite(time) || time<this.started+REFERENCE_DURATION) return;
    for (const key of this.channels) {
      const valid=this.slots[key]!.map(s=>s.value).filter((v):v is number=>v!==null).sort((a,b)=>a-b);
      const count=valid.length,middle=Math.floor(count/2),coverage=count/SLOT_COUNT;
      const median=coverage>=.8 ? (count%2 ? valid[middle] : (valid[middle-1]+valid[middle])/2) : null;
      this.summaries[key]={median,valid:count,total:SLOT_COUNT,coverage};
    }
    this.phase=Object.values(this.summaries).some(s=>s.median!==null) ? 'ready' : 'unavailable';
    this.slots={};
  }
  progress(time:number) {return this.phase==='collecting' ? Math.max(0,Math.min(1,(time-this.started)/REFERENCE_DURATION)) : 0;}
  clear() {this.phase='idle';this.started=0;this.channels=[];this.summaries={};this.slots={};}
}
