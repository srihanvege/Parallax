import {describe,it,expect,vi} from 'vitest';
import {Transcriber,cleanTranscript} from './transcriber';
const timing=(speakingMs:number)=>({onsetMs:0,endMs:speakingMs,speakingMs,pauseCount:0,pauseMs:0,longestPauseMs:0,startedEarly:false,thresholdDb:-50});
class FakeWorker {onmessage:((e:{data:unknown})=>void)|null=null;onerror=null;sent:{id:number}[]=[];terminate=vi.fn();postMessage(m:{id:number}){this.sent.push(m);}reply(data:unknown){this.onmessage?.({data});}}
describe('transcripts',()=>{
  it('drops invented text for silence, sound tags and broken timestamps',()=>{
    expect(cleanTranscript('Thank you.',[{text:'Thank',startMs:0,endMs:1}],timing(0))).toEqual({text:'',words:[]});
    const t=cleanTranscript(' [BLANK_AUDIO] Yes,  I did. ',[{text:' [BLANK_AUDIO]',startMs:0,endMs:5},{text:' Yes,',startMs:10,endMs:20},{text:' I',startMs:NaN,endMs:2}],timing(900));
    expect(t.text).toBe('Yes, I did.');expect(t.words).toEqual([{text:'Yes,',startMs:10,endMs:20}]);
  });
  it('keeps markup as literal text',()=>{expect(cleanTranscript('<img src=x onerror=alert(1)>',[],null).text).toBe('<img src=x onerror=alert(1)>');});
});
describe('transcriber jobs',()=>{
  it('matches results to jobs in any order and rejects on failure or stop',async()=>{
    const w=new FakeWorker(),status=vi.fn(),t=new Transcriber(status,()=>w as unknown as Worker);
    const a=t.transcribe(new Float32Array(4),null),b=t.transcribe(new Float32Array(4),null),c=t.transcribe(new Float32Array(4),null),d=t.transcribe(new Float32Array(4),null);
    w.reply({type:'result',id:2,text:'two',words:[]});w.reply({type:'result',id:1,text:'one',words:[]});w.reply({type:'error',id:3,message:'bad'});
    expect((await a).text).toBe('one');expect((await b).text).toBe('two');await expect(c).rejects.toThrow('bad');
    t.stop();await expect(d).rejects.toThrow('stopped');expect(w.terminate).toHaveBeenCalled();
    await expect(t.transcribe(new Float32Array(4),null)).rejects.toThrow('unavailable');
    w.reply({type:'ready'});expect(status).toHaveBeenLastCalledWith('Transcription ready');
  });
});
