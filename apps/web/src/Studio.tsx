import { useEffect, useRef, useState } from 'react';
import { CaptureController } from './capture';

export function Studio() {
  const [camera, setCamera] = useState(false), [audio, setAudio] = useState(false);
  const [status, setStatus] = useState('Devices off'), [busy, setBusy] = useState(false);
  const [active, setActive] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const mounted = useRef(true);
  const request = useRef(0);
  const controller = useRef(new CaptureController<MediaStream>(choices => {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Device preview requires a supported browser on localhost or HTTPS.');
    return navigator.mediaDevices.getUserMedia({video: choices.camera, audio: choices.audio});
  }));
  const stop = () => {
    request.current += 1;
    controller.current.stop();
    if (video.current) video.current.srcObject = null;
    setBusy(false); setActive(false); setStatus('Devices off');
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
      setActive(true); setStatus(camera ? 'Camera preview active' : 'Microphone active · no audio playback');
    } catch (error) {
      if (mounted.current && generation === request.current) setStatus(error instanceof Error ? error.message : 'Could not access devices');
    } finally {
      if (mounted.current && generation === request.current) setBusy(false);
    }
  };
  return <section className="studio" aria-labelledby="studio-heading">
    <p className="eyebrow">STUDIO / DEVICE PREVIEW</p>
    <h2 id="studio-heading">Your devices. Your choice.</h2>
    <p>Preview your own camera or microphone. Nothing is recorded, uploaded, transcribed or analyzed. Switching tabs or stopping releases devices.</p>
    <div className="device-choices"><label><input type="checkbox" checked={camera} disabled={busy || active} onChange={e => setCamera(e.target.checked)}/> Camera</label><label><input type="checkbox" checked={audio} disabled={busy || active} onChange={e => setAudio(e.target.checked)}/> Microphone</label></div>
    <video ref={video} autoPlay playsInline muted hidden={!active || !camera} aria-label="Local camera preview"/>
    <div className="device-actions"><button disabled={busy || active || (!camera && !audio)} onClick={start}>Enable selected devices</button><button disabled={!busy && !active} onClick={stop}>Stop and release devices</button></div>
    <p role="status">{status}</p>
  </section>;
}
