import { FilesetResolver, HandLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision';
import { GestureType, HandTrackingSnapshot } from '../types/christmas';

const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

function dist2D(a: NormalizedLandmark, b: NormalizedLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function isFingerExtended(lm: NormalizedLandmark[], tipIdx: number, pipIdx: number): boolean {
  const wrist = lm[0];
  return dist2D(wrist, lm[tipIdx]) > dist2D(wrist, lm[pipIdx]) * 1.12;
}

function isThumbExtended(lm: NormalizedLandmark[]): boolean {
  const palmSize = Math.max(dist2D(lm[0], lm[9]), 0.05);
  return dist2D(lm[4], lm[17]) > palmSize * 0.95 && dist2D(lm[4], lm[5]) > palmSize * 0.42;
}

export function classifyHandGesture(lm: NormalizedLandmark[]): {
  gesture: GestureType;
  pinchStrength: number;
  palmX: number;
  palmY: number;
  handRoll: number;
} {
  const palmSize = Math.max(dist2D(lm[0], lm[9]), 0.05);

  const thumbExt = isThumbExtended(lm);
  const indexExt = isFingerExtended(lm, 8, 6);
  const middleExt = isFingerExtended(lm, 12, 10);
  const ringExt = isFingerExtended(lm, 16, 14);
  const pinkyExt = isFingerExtended(lm, 20, 18);
  const fourFingerCount =
    (indexExt ? 1 : 0) + (middleExt ? 1 : 0) + (ringExt ? 1 : 0) + (pinkyExt ? 1 : 0);

  // Pinch / Grab metric: thumb tip (#4) close to index tip (#8) or middle tip (#12)
  const pinchIndex = dist2D(lm[4], lm[8]) / palmSize;
  const pinchMiddle = dist2D(lm[4], lm[12]) / palmSize;
  const minGrabDist = Math.min(pinchIndex, pinchMiddle);
  const pinchStrength = Math.max(0, Math.min(1, 1 - (minGrabDist - 0.16) / 0.36));

  // Claw / half-curl grab detection (fingers partially bent toward palm center, not tightly clenched fist)
  const palmCenterX = (lm[0].x + lm[5].x + lm[9].x + lm[13].x + lm[17].x) / 5;
  const palmCenterY = (lm[0].y + lm[5].y + lm[9].y + lm[13].y + lm[17].y) / 5;
  const avgTipToPalm =
    (Math.hypot(lm[8].x - palmCenterX, lm[8].y - palmCenterY) +
      Math.hypot(lm[12].x - palmCenterX, lm[12].y - palmCenterY) +
      Math.hypot(lm[16].x - palmCenterX, lm[16].y - palmCenterY)) /
    (3 * palmSize);

  // Palm center (mirrored X for natural mirror control)
  const cx = (lm[0].x + lm[9].x) * 0.5;
  const cy = (lm[0].y + lm[9].y) * 0.5;
  const palmX = (0.5 - cx) * 2.0; // -1..1
  const palmY = (0.5 - cy) * 2.0; // -1..1

  // Hand roll angle: orientation of wrist (#0) -> middle MCP (#9) relative to upright
  // Mirrored X so tilting hand clockwise gives positive roll
  const dx = lm[0].x - lm[9].x;
  const dy = lm[0].y - lm[9].y;
  const handRoll = Math.atan2(dx, Math.max(dy, 0.05));

  let gesture: GestureType = 'none';
  if (minGrabDist < 0.34 && (fourFingerCount >= 1 || avgTipToPalm > 0.45)) {
    // Grab / Pinch action: thumb + index/middle pinch or open-claw grab
    gesture = 'grab';
  } else if (fourFingerCount === 0 && avgTipToPalm <= 0.48) {
    // Tightly closed Fist -> Assemble Tree
    gesture = 'fist';
  } else if (indexExt && middleExt && !ringExt && !pinkyExt) {
    // Victory -> Cycle glow theme
    gesture = 'victory';
  } else if (fourFingerCount >= 4 && (thumbExt || minGrabDist > 0.42)) {
    // Open 5 fingers -> Scattered space + hand camera orbit
    gesture = 'open_palm';
  } else if (fourFingerCount >= 2 && avgTipToPalm < 0.68 && minGrabDist < 0.44) {
    // Mid-air claw grab fallback
    gesture = 'grab';
  }

  return { gesture, pinchStrength, palmX, palmY, handRoll };
}

export function drawHandOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  landmarks: NormalizedLandmark[] | null,
  gesture: GestureType
) {
  ctx.clearRect(0, 0, width, height);
  if (!landmarks || landmarks.length === 0) return;

  ctx.save();
  ctx.translate(width, 0);
  ctx.scale(-1, 1);

  const accentColor =
    gesture === 'grab'
      ? '#ffd88a'
      : gesture === 'open_palm'
        ? '#6fd99e'
        : gesture === 'fist'
          ? '#d64550'
          : '#e7bd63';

  ctx.strokeStyle = 'rgba(231, 189, 99, 0.6)';
  ctx.lineWidth = 1.8;
  for (const [start, end] of HAND_CONNECTIONS) {
    const a = landmarks[start];
    const b = landmarks[end];
    ctx.beginPath();
    ctx.moveTo(a.x * width, a.y * height);
    ctx.lineTo(b.x * width, b.y * height);
    ctx.stroke();
  }

  for (let i = 0; i < landmarks.length; i++) {
    const pt = landmarks[i];
    const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
    ctx.fillStyle = isTip ? accentColor : 'rgba(248, 242, 230, 0.88)';
    ctx.beginPath();
    ctx.arc(pt.x * width, pt.y * height, isTip ? 4.2 : 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export class HandTrackerController {
  private landmarker: HandLandmarker | null = null;
  private stream: MediaStream | null = null;
  private rafId = 0;
  private running = false;
  private lastVideoTime = -1;
  private smoothPalmX = 0;
  private smoothPalmY = 0;
  private smoothRoll = 0;
  private smoothPinch = 0;

  async start(
    videoEl: HTMLVideoElement,
    overlayCanvas: HTMLCanvasElement,
    onSnapshot: (snap: HandTrackingSnapshot) => void
  ): Promise<void> {
    if (this.running) return;

    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('当前浏览器环境不支持摄像头访问');
    }

    this.stream = await navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: 640 },
        height: { ideal: 480 },
        facingMode: 'user',
      },
      audio: false,
    });

    videoEl.srcObject = this.stream;
    await videoEl.play();

    if (!this.landmarker) {
      const vision = await FilesetResolver.forVisionTasks('/mediapipe-wasm');
      this.landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: MODEL_URL,
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });
    }

    this.running = true;
    const ctx = overlayCanvas.getContext('2d');

    const loop = () => {
      if (!this.running) return;

      if (
        this.landmarker &&
        videoEl.readyState >= 2 &&
        videoEl.currentTime !== this.lastVideoTime
      ) {
        this.lastVideoTime = videoEl.currentTime;
        const result = this.landmarker.detectForVideo(videoEl, performance.now());

        if (result.landmarks && result.landmarks.length > 0) {
          const lm = result.landmarks[0];
          const classified = classifyHandGesture(lm);
          this.smoothPalmX += (classified.palmX - this.smoothPalmX) * 0.24;
          this.smoothPalmY += (classified.palmY - this.smoothPalmY) * 0.24;
          this.smoothRoll += (classified.handRoll - this.smoothRoll) * 0.24;
          this.smoothPinch += (classified.pinchStrength - this.smoothPinch) * 0.35;

          const score = result.handedness?.[0]?.[0]?.score ?? 0.9;
          const handName = result.handedness?.[0]?.[0]?.categoryName ?? 'Hand';

          if (ctx) {
            drawHandOverlay(
              ctx,
              overlayCanvas.width,
              overlayCanvas.height,
              lm,
              classified.gesture
            );
          }

          onSnapshot({
            detected: true,
            gesture: classified.gesture,
            confidence: score,
            palmX: this.smoothPalmX,
            palmY: this.smoothPalmY,
            handRoll: this.smoothRoll,
            pinchStrength: this.smoothPinch,
            handedness: handName,
          });
        } else {
          if (ctx) {
            ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
          }
          onSnapshot({
            detected: false,
            gesture: 'none',
            confidence: 0,
            palmX: this.smoothPalmX,
            palmY: this.smoothPalmY,
            handRoll: this.smoothRoll,
            pinchStrength: 0,
            handedness: '',
          });
        }
      }

      this.rafId = requestAnimationFrame(loop);
    };

    this.rafId = requestAnimationFrame(loop);
  }

  stop(videoEl: HTMLVideoElement | null, overlayCanvas: HTMLCanvasElement | null): void {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (videoEl) {
      videoEl.srcObject = null;
    }
    if (overlayCanvas) {
      const ctx = overlayCanvas.getContext('2d');
      ctx?.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    }
  }

  dispose(): void {
    this.stop(null, null);
    if (this.landmarker) {
      this.landmarker.close();
      this.landmarker = null;
    }
  }
}
