/// <reference lib="webworker" />
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { measureFace } from './faceGeometry';
declare const self: DedicatedWorkerGlobalScope;
let landmarker: FaceLandmarker | null = null;
self.onmessage = async (event: MessageEvent) => {
  const message = event.data;
  if (message.type === 'init') {
    try {
      const files = await FilesetResolver.forVisionTasks(`${self.location.origin}/vendor/mediapipe`, true);
      landmarker = await FaceLandmarker.createFromOptions(files, {
        baseOptions:{modelAssetPath:`${self.location.origin}/models/face_landmarker.task`, delegate:'CPU'},
        runningMode:'VIDEO', numFaces:2,
        minFaceDetectionConfidence:.6, minFacePresenceConfidence:.6, minTrackingConfidence:.6,
        outputFaceBlendshapes:false, outputFacialTransformationMatrixes:true,
      });
      self.postMessage({type:'ready'});
    } catch {
      self.postMessage({type:'error', message:'Face model could not load. Restart the app with npm run dev and retry in a recent browser.'});
    }
    return;
  }
  if (message.type === 'frame') {
    const bitmap: ImageBitmap = message.bitmap;
    try {
      if (!landmarker) throw new Error('Not ready');
      const started = performance.now();
      const result = landmarker.detectForVideo(bitmap, message.time);
      const frame = measureFace(result.faceLandmarks, bitmap.width, bitmap.height, result.facialTransformationMatrixes?.[0]?.data);
      self.postMessage({type:'frame', time:message.time, processingMs:performance.now() - started, frame});
    } catch {
      self.postMessage({type:'error', message:'Face tracking failed. Stop and restart the live test.'});
    } finally {bitmap.close();}
  }
};
