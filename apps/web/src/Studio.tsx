import { useEffect, useRef, useState } from 'react';
import { CaptureController } from './capture';
import { monitorAudio, type AudioMeasurement } from './audio';
import { monitorFace, type LiveFaceResult } from './liveFace';
import { LiveReference } from './liveReference';
import { ReferencePanel } from './ReferencePanel';
import { LiveStudy } from './liveStudy';
import { StudyPanel } from './StudyPanel';
import { PersonalQuestions } from './personalQuestions';
import { QuestionsPanel } from './QuestionsPanel';
import { TruthGame } from './truthGame';
import { TruthGamePanel } from './TruthGamePanel';
import { BlinkCounter, EyeCalibration, FACE_MAP, type CalibrationMode, type Dip, type FaceFrame } from './faceGeometry';

const qualityText: Record<FaceFrame['quality'], string> = {
  tracked:'One face tracked · experimental geometry', 'no-face':'No usable face · face the camera in good light',
  'multiple-faces':'Multiple faces · measurements paused', 'too-small':'Move closer to the camera',
  turned:'Face the camera more directly', 'invalid-landmarks':'Landmarks unavailable · adjust lighting and position',
};
interface FaceView extends LiveFaceResult { normalized: [number,number] | null; blinks: number; lastDip: Dip | null }
const dipText: Record<Dip['result'], string> = {
  counted:'counted', 'not-closed-enough':'not closed enough', 'too-short':'too short', 'too-long':'too long', interrupted:'tracking interrupted',
};
const describeDip = (dip: Dip | null) => dip ? `Last eye dip: ${dipText[dip.result]} · lowest openness ${dip.lowest.toFixed(2)} (needs ≤ 0.30)` : 'No eye dip seen yet';
const initialCalibration = 'Calibrate open and closed eyes to count blink candidates.';

export function Studio() {
  const [camera, setCamera] = useState(false), [audio, setAudio] = useState(false);
  const [status, setStatus] = useState('Devices off'), [busy, setBusy] = useState(false);
  const [active, setActive] = useState(false), [mirror, setMirror] = useState(true);
  const [measurement, setMeasurement] = useState<AudioMeasurement | null>(null);
  const [face, setFace] = useState<FaceView | null>(null), [faceStatus, setFaceStatus] = useState('Camera disabled');
  const [calibrationText, setCalibrationText] = useState(initialCalibration);
  const [calibrating, setCalibrating] = useState(false), [calibrated, setCalibrated] = useState(false);
  const stopAudio = useRef<(() => void) | null>(null), stopFace = useRef<(() => void) | null>(null);
  const calibration = useRef(new EyeCalibration()), blinks = useRef(new BlinkCounter());
  const study=useRef(new LiveStudy());
  const questions=useRef(new PersonalQuestions());
  const game=useRef(new TruthGame());
  const [,refreshStudy]=useState(0);
  const reference=useRef(new LiveReference()), referenceTimer=useRef<number | undefined>(undefined);
  const [,refreshReference]=useState(0);
  const clearReference=()=>{clearInterval(referenceTimer.current);referenceTimer.current=undefined;reference.current.clear();refreshReference(n=>n+1);};
  const startReference=()=>{
    clearInterval(referenceTimer.current);reference.current.start(performance.now(),{camera,audio});refreshReference(n=>n+1);
    referenceTimer.current=window.setInterval(()=>{
      reference.current.finish(performance.now());refreshReference(n=>n+1);
      if(reference.current.phase!=='collecting'){clearInterval(referenceTimer.current);referenceTimer.current=undefined;}
    },100);
  };
  const missingSince = useRef<number | null>(null);
  const video = useRef<HTMLVideoElement>(null), overlay = useRef<HTMLCanvasElement>(null);
  const mounted = useRef(true), request = useRef(0);
  const controller = useRef(new CaptureController<MediaStream>(choices => {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Live tests require a supported browser on localhost or HTTPS.');
    return navigator.mediaDevices.getUserMedia({
      video:choices.camera ? {width:{ideal:640},height:{ideal:480},frameRate:{ideal:30,max:30}} : false,
      audio:choices.audio ? {echoCancellation:false,noiseSuppression:false,autoGainControl:false} : false,
    });
  }));
  const resetCalibration = () => {
    clearReference();
    calibration.current = new EyeCalibration(); blinks.current = new BlinkCounter(); missingSince.current = null;
    setCalibrationText(initialCalibration); setCalibrating(false); setCalibrated(false);
    setFace(old => old ? {...old,normalized:null,blinks:0,lastDip:null} : null);
  };
  const release = () => {
    clearInterval(referenceTimer.current); referenceTimer.current=undefined; reference.current.clear();
    study.current.clear();questions.current.clear();game.current.clear();
    request.current += 1;
    stopAudio.current?.(); stopAudio.current = null;
    stopFace.current?.(); stopFace.current = null;
    controller.current.stop();
    if (video.current) video.current.srcObject = null;
    const canvas = overlay.current;
    if (canvas) canvas.getContext('2d')?.clearRect(0,0,canvas.width,canvas.height);
  };
  const stop = () => {
    release(); resetCalibration();
    setBusy(false); setActive(false); setMeasurement(null); setFace(null);
    setStatus('Devices off'); setFaceStatus('Camera disabled');
  };
  useEffect(() => {
    mounted.current = true;
    const hidden = () => {if (document.hidden) stop();};
    window.addEventListener('pagehide', stop);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      mounted.current = false; release();
      window.removeEventListener('pagehide', stop);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, []);
  const draw = (frame: FaceFrame) => {
    const canvas=overlay.current, player=video.current;
    if (!canvas || !player) return;
    if (canvas.width !== player.videoWidth) canvas.width=player.videoWidth;
    if (canvas.height !== player.videoHeight) canvas.height=player.videoHeight;
    const context=canvas.getContext('2d'); if (!context) return;
    context.clearRect(0,0,canvas.width,canvas.height);
    if (frame.quality !== 'tracked') return;
    context.strokeStyle='#76dfcf'; context.fillStyle='#76dfcf'; context.lineWidth=2;
    for (const indices of [FACE_MAP.leftEye,FACE_MAP.rightEye]) {
      context.beginPath(); indices.forEach((i,n) => {
        const p=frame.points[i]; const x=p.x*canvas.width,y=p.y*canvas.height;
        if (!n) context.moveTo(x,y); else context.lineTo(x,y);
      }); context.closePath(); context.stroke();
    }
    for (const i of [...FACE_MAP.mouth,...FACE_MAP.irises]) {
      const p=frame.points[i]; if (!p) continue;
      context.beginPath(); context.arc(p.x*canvas.width,p.y*canvas.height,2.5,0,Math.PI*2); context.fill();
    }
  };
  const start = async () => {
    resetCalibration(); setFace(null); setMeasurement(null);
    const generation=++request.current;
    const current=() => mounted.current && generation===request.current;
    setBusy(true); setStatus('Waiting for browser permission…');
    try {
      const stream=await controller.current.start({camera,audio});
      if (!stream || !current()) return;
      stream.getTracks().forEach(track => track.addEventListener('ended', () => {
        if (current()) {stop(); setStatus('Device ended or permission was revoked');}
      }, {once:true}));
      if (video.current) video.current.srcObject=stream;
      if (audio) stopAudio.current=monitorAudio(stream, frame => {
        if (current()) {
          const values={pitchHz:frame.pitchHz,levelDb:frame.quality==='clipping' ? null : frame.levelDb};
          reference.current.add(performance.now(),values);study.current.add(performance.now(),values);questions.current.add(performance.now(),values);game.current.add(performance.now(),values);
          setMeasurement(frame);
        }
      }, message => {if (current()) {stop(); setStatus(message);}});
      setActive(true);
      if (camera && video.current) {
        stopFace.current=monitorFace(video.current, result => {
          if (!current()) return;
          if (result.frame.quality==='multiple-faces') {stop(); setStatus('More than one face detected. Devices released. Restart when alone.'); return;}
          const geometry=result.frame.geometry;
          study.current.add(result.time,{leftEAR:geometry?.leftEAR ?? null,rightEAR:geometry?.rightEAR ?? null,mouthGap:geometry?.mouthGap ?? null});
          game.current.add(result.time,{leftEAR:geometry?.leftEAR ?? null,rightEAR:geometry?.rightEAR ?? null,mouthGap:geometry?.mouthGap ?? null});
          questions.current.add(result.time,{leftEAR:geometry?.leftEAR ?? null,rightEAR:geometry?.rightEAR ?? null,mouthGap:geometry?.mouthGap ?? null});
          reference.current.add(result.time,{leftEAR:geometry?.leftEAR ?? null,rightEAR:geometry?.rightEAR ?? null,mouthGap:geometry?.mouthGap ?? null});
          if (!geometry) {
            missingSince.current ??= result.time;
            if(result.time-missingSince.current>2000 && reference.current.phase!=='idle') clearReference();
          }
          else {
            if (missingSince.current!==null && result.time-missingSince.current>2000) resetCalibration();
            missingSince.current=null;
          }
          calibration.current.update(result.time,geometry);
          const normalized=calibration.current.normalize(geometry);
          blinks.current.update(result.time,normalized?.[0] ?? null,normalized?.[1] ?? null);
          setFace({...result,normalized,blinks:blinks.current.count,lastDip:blinks.current.lastDip});
          setFaceStatus(qualityText[result.frame.quality]);
          setCalibrationText(calibration.current.message);
          setCalibrating(calibration.current.pending!==null);
          setCalibrated(Boolean(calibration.current.open && calibration.current.closed));
          draw(result.frame);
        }, message => {if (current()) setFaceStatus(message);});
      }
      setStatus('Live test active · processing on this computer');
    } catch (error) {
      if (current()) {stop(); setStatus(error instanceof Error ? error.message : 'Could not access devices');}
    } finally {if (current()) setBusy(false);}
  };
  const calibrate = (mode: CalibrationMode) => {
    clearReference();
    calibration.current.begin(mode); blinks.current=new BlinkCounter();
    setCalibrating(true); setCalibrationText(calibration.current.message);
    setFace(old => old ? {...old,normalized:null,blinks:0,lastDip:null} : null);
  };
  const blinkCount=() => calibration.current.open && calibration.current.closed ? blinks.current.count : null;
  const geometry=face?.frame.geometry;
  const number=(value: number | null | undefined, digits=2) => value==null ? '—' : value.toFixed(digits);
  return <section className={`studio ${(study.current.phase==='answer'||questions.current.phase==='answer'||game.current.phase==='answer')?'is-answering':''}`} id="live" aria-labelledby="studio-heading">
    <p className="eyebrow">STUDIO / LIVE TEST · EXPERIMENTAL</p>
    <h2 id="studio-heading">See and hear changes live.</h2>
    <p>Enable your camera and microphone. Watch eye openness, mouth movement, pitch and input level as you speak. Nothing is recorded or uploaded.</p>
    <div className="device-choices">
      <label><input type="checkbox" checked={camera} disabled={busy || active} onChange={e => setCamera(e.target.checked)}/> Camera</label>
      <label><input type="checkbox" checked={audio} disabled={busy || active} onChange={e => setAudio(e.target.checked)}/> Microphone</label>
      <label><input type="checkbox" checked={mirror} onChange={e => setMirror(e.target.checked)}/> Mirror preview</label>
    </div>
    <div className="device-actions"><button className="primary" disabled={busy || active || (!camera && !audio)} onClick={start}>Start live test</button><button disabled={!busy && !active} onClick={stop}>Stop and release devices</button></div>
    <p role="status">{status}</p>
    <div className={`live-workspace ${camera ? 'with-camera' : ''}`}><div className="live-camera-column" hidden={!camera}>
    <div className={`camera-preview ${mirror ? 'mirrored' : ''}`} hidden={!active || !camera}>
      <video ref={video} autoPlay playsInline muted aria-label="Local camera preview"/>
      <canvas ref={overlay} aria-label="Eye and mouth landmark overlay"/>
    </div>
    {camera && <div className="face-calibration">
      <p role="status">{faceStatus}{geometry ? ` · ${face?.processingMs.toFixed(0)} ms inference` : ''}</p>
      <p>For blink candidates: face the camera, sample open eyes, then sample gently closed eyes. Each step takes two seconds. Left and right refer to your own eyes.</p>
      <div className="device-actions">
        <button disabled={!geometry || !active || calibrating || reference.current.phase==='collecting' || study.current.phase!=='idle' || questions.current.phase!=='idle' || game.current.phase!=='idle'} onClick={() => calibrate('open')}>Sample open eyes · 2s</button>
        <button disabled={!geometry || !active || calibrating || reference.current.phase==='collecting' || study.current.phase!=='idle' || questions.current.phase!=='idle' || game.current.phase!=='idle'} onClick={() => calibrate('closed')}>Sample closed eyes · 2s</button>
        <button disabled={!active || study.current.phase!=='idle' || questions.current.phase!=='idle' || game.current.phase!=='idle'} onClick={resetCalibration}>Reset calibration</button>
      </div>
      <p role="status">{calibrationText}</p>
    </div>}
    </div>
    <div className="live-metrics" aria-label="Live measurements">
      <section><span>Left eye openness</span><strong>{number(geometry?.leftEAR)}</strong><small>Eye aspect ratio · anatomical left</small></section>
      <section><span>Right eye openness</span><strong>{number(geometry?.rightEAR)}</strong><small>Eye aspect ratio · anatomical right</small></section>
      <section><span>Mouth opening</span><strong>{number(geometry?.mouthGap)}</strong><small>Lip separation / mouth width</small></section>
      <section><span>Blink candidates</span><strong>{calibrated && !calibrating && geometry ? face?.blinks ?? 0 : '—'}</strong><small>{calibrated ? 'Since calibration · gaps interrupt candidates' : 'Requires both eye calibration steps'}</small>{calibrated && !calibrating && <small className="blink-diagnostic" role="status">{describeDip(face?.lastDip ?? null)}</small>}</section>
      <section><span>Relative iris offset · L / R</span><strong>{number(geometry?.leftIris)} / {number(geometry?.rightIris)}</strong><small>Eye widths · not calibrated gaze direction</small></section>
      <section><span>Periodic pitch estimate</span><strong>{measurement?.pitchHz != null ? `${Math.round(measurement.pitchHz)} Hz` : '—'}</strong><small>{measurement ? {quiet:'Too quiet for pitch',clipping:'Clipping · lower microphone gain',periodic:'Experimental · 65–400 Hz range',aperiodic:'No stable periodic signal'}[measurement.quality] : 'Enable microphone to begin'}</small></section>
      <section><span>Input level</span><strong>{measurement?.levelDb != null ? `${measurement.levelDb.toFixed(1)} dBFS` : '—'}</strong><small>Relative digital level · not sound pressure</small></section>
    </div>
    </div>
    <ReferencePanel reference={reference.current} progress={reference.current.progress(performance.now())}
      current={{leftEAR:geometry?.leftEAR ?? null,rightEAR:geometry?.rightEAR ?? null,mouthGap:geometry?.mouthGap ?? null,pitchHz:measurement?.pitchHz ?? null,levelDb:measurement?.quality==='clipping' ? null : measurement?.levelDb ?? null}}
      enabled={active && !busy && !calibrating && study.current.phase==='idle' && questions.current.phase==='idle' && game.current.phase==='idle' && (audio || Boolean(geometry))} onStart={startReference} onClear={clearReference}/>
    <TruthGamePanel game={game.current} enabled={active && !busy && !calibrating && study.current.phase==='idle' && questions.current.phase==='idle'} devices={{camera,audio}} blinkCount={blinkCount} onChange={()=>refreshStudy(n=>n+1)} onBegin={clearReference}/>
    <QuestionsPanel questions={questions.current} enabled={active && !busy && !calibrating && study.current.phase==='idle' && game.current.phase==='idle'} devices={{camera,audio}} onChange={()=>refreshStudy(n=>n+1)} onBegin={clearReference}/>
    <StudyPanel study={study.current} active={active && !busy && !calibrating && questions.current.phase==='idle' && game.current.phase==='idle'} devices={{camera,audio}} onChange={()=>refreshStudy(n=>n+1)} onBegin={clearReference}/>
    <p>Landmarks can be inaccurate with occlusion, glasses, poor lighting or head turns. A second detected face ends the test. Switching tabs clears live values and releases devices. Pitch can respond to background voices or music. These are experimental measurements, not a deception probability.</p>
  </section>;
}
