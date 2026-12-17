import { useEffect, useRef, useState } from 'react';
import { CaptureController } from './capture';
import { monitorAudio, type AudioMeasurement } from './audio';

export function Studio() {
  const [camera, setCamera] = useState(false), [audio, setAudio] = useState(false);
  const [status, setStatus] = useState('Devices off'), [busy, setBusy] = useState(false);
  const [active, setActive] = useState(false);
  const [measurement, setMeasurement] = useState<AudioMeasurement | null>(null);
  const stopAudio = useRef<(() => void) | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const mounted = useRef(true);
  const request = useRef(0);
  const controller = useRef(new CaptureController<MediaStream>(choices => {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Device preview requires a supported browser on localhost or HTTPS.');
    return navigator.mediaDevices.getUserMedia({video: choices.camera, audio: choices.audio ? {echoCancellation:false, noiseSuppression:false, autoGainControl:false} : false});
  }));
  const stop = () => {
    request.current += 1;
    stopAudio.current?.(); stopAudio.current = null;
    controller.current.stop();
    if (video.current) video.current.srcObject = null;
    setBusy(false); setActive(false); setMeasurement(null); setStatus('Devices off');
  };
  useEffect(() => {
    mounted.current = true;
    const release = () => stop();
    const hidden = () => {if (document.hidden) stop();};
    window.addEventListener('pagehide', release);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      mounted.current = false;
      request.current += 1;
      stopAudio.current?.(); stopAudio.current = null;
      controller.current.stop();
      window.removeEventListener('pagehide', release);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, []);
  const start = async () => {
    const generation = ++request.current;
    setBusy(true); setStatus('Waiting for browser permission…');
    try {
      const stream = await controller.current.start({camera, audio});
      if (!stream || !mounted.current || generation !== request.current) return;
      stream.getTracks().forEach(track => track.addEventListener('ended', () => {
        if (generation === request.current && mounted.current) {stop(); setStatus('Device ended or permission was revoked');}
      }, {once:true}));
      if (video.current) video.current.srcObject = stream;
      if (audio) {
        stopAudio.current = monitorAudio(stream, frame => {
          if (mounted.current && generation === request.current) setMeasurement(frame);
        }, message => {
          if (mounted.current && generation === request.current) {stop(); setStatus(message);}
        });
      }
      setActive(true); setStatus(audio ? 'Live test active · audio measured locally' : 'Camera preview active · facial measurements coming next');
    } catch (error) {
      if (mounted.current && generation === request.current) {stop(); setStatus(error instanceof Error ? error.message : 'Could not access devices');}
    } finally {
      if (mounted.current && generation === request.current) setBusy(false);
    }
  };
  return <section className="studio" aria-labelledby="studio-heading">
    <p className="eyebrow">STUDIO / LIVE TEST</p>
    <h2 id="studio-heading">See and hear changes live.</h2>
    <p>Enable your camera and microphone to test live. Audio measurements update as you speak. Nothing is recorded or uploaded; stopping or switching tabs clears the live values and releases devices.</p>
    <div className="device-choices"><label><input type="checkbox" checked={camera} disabled={busy || active} onChange={e => setCamera(e.target.checked)}/> Camera</label><label><input type="checkbox" checked={audio} disabled={busy || active} onChange={e => setAudio(e.target.checked)}/> Microphone</label></div>
    <video ref={video} autoPlay playsInline muted hidden={!active || !camera} aria-label="Local camera preview"/>
    <div className="device-actions"><button disabled={busy || active || (!camera && !audio)} onClick={start}>Start live test</button><button disabled={!busy && !active} onClick={stop}>Stop and release devices</button></div>
    <p role="status">{status}</p>
    <div className="live-metrics" aria-label="Live audio measurements">
      <section><span>Input level</span><strong>{measurement?.levelDb != null ? `${measurement.levelDb.toFixed(1)} dBFS` : '—'}</strong><small>Relative digital level · not sound pressure</small></section>
      <section><span>Periodic pitch estimate</span><strong>{measurement?.pitchHz != null ? `${Math.round(measurement.pitchHz)} Hz` : '—'}</strong><small>{measurement ? {quiet:'Too quiet for pitch', clipping:'Clipping · lower microphone gain', periodic:'Experimental · 65–400 Hz range', aperiodic:'No stable periodic signal'}[measurement.quality] : 'Enable microphone to begin'}</small></section>
      <section><span>Facial cues</span><strong>Not available yet</strong><small>Camera currently provides live preview</small></section>
    </div>
    <p>Pitch can respond to music or background voices. These measurements do not identify speech, facial cues or deception. Microphone processing can affect values.</p>
  </section>;
}
