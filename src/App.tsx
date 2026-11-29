import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import ChristmasViewport from './components/ChristmasViewport';
import ControlDock from './components/ControlDock';
import GestureCameraPip from './components/GestureCameraPip';
import { DEFAULT_MEMORIES } from './scene/photoTextures';
import {
  CameraStatus,
  GestureType,
  HandTrackingSnapshot,
  PALETTE_THEMES,
  PaletteThemeId,
  PhotoMemoryItem,
  SceneMode,
} from './types/christmas';
import { HandTrackerController } from './vision/handTracker';
import { WinterAudioEngine } from './audio/winterAudioEngine';

const THEME_ORDER: PaletteThemeId[] = ['imperial', 'crimson', 'emerald', 'champagne'];

const STATE_LABELS: Record<SceneMode, string> = {
  assembled: '合拢态',
  scattered: '散开态',
  zoomed: '照片放大态',
};

export default function App() {
  const [mode, setMode] = useState<SceneMode>('assembled');
  const [themeId, setThemeId] = useState<PaletteThemeId>('imperial');
  const [memories, setMemories] = useState<PhotoMemoryItem[]>(DEFAULT_MEMORIES);
  const [pendingUploadFiles, setPendingUploadFiles] = useState<File[]>([]);
  const [focusedPhotoIndex, setFocusedPhotoIndex] = useState<number | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isAudioActive, setIsAudioActive] = useState(false);

  const [cameraStatus, setCameraStatus] = useState<CameraStatus>({
    active: false,
    loading: false,
    error: null,
  });
  const [handSnapshot, setHandSnapshot] = useState<HandTrackingSnapshot>({
    detected: false,
    gesture: 'none',
    confidence: 0,
    palmX: 0,
    palmY: 0,
    handRoll: 0,
    pinchStrength: 0,
    handedness: '',
  });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const trackerRef = useRef<HandTrackerController | null>(null);
  const handSnapshotRef = useRef<HandTrackingSnapshot>(handSnapshot);
  const nearestPhotoFnRef = useRef<(() => number | null) | null>(null);

  const lastVictorySwitchRef = useRef(0);
  const stableGestureRef = useRef<GestureType>('none');
  const candidateGestureRef = useRef<GestureType>('none');
  const candidateFramesRef = useRef(0);
  const focusedPhotoRef = useRef<number | null>(focusedPhotoIndex);
  focusedPhotoRef.current = focusedPhotoIndex;
  const audioEngineRef = useRef<WinterAudioEngine | null>(null);
  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;
  const isAudioActiveRef = useRef(isAudioActive);
  isAudioActiveRef.current = isAudioActive;

  // Selecting a photo from the 3D scene enters Photo Zoomed state (background stays scattered)
  const handleSelectPhoto = useCallback((idx: number | null) => {
    if (idx === null) {
      setFocusedPhotoIndex(null);
      setMode((prev) => (prev === 'zoomed' ? 'scattered' : prev));
    } else {
      setFocusedPhotoIndex(idx);
      setMode('zoomed');
    }
  }, []);

  // State switcher in the bottom dock
  const handleChangeMode = useCallback(
    (nextMode: SceneMode) => {
      if (nextMode === 'zoomed') {
        const targetIdx =
          focusedPhotoRef.current ?? nearestPhotoFnRef.current?.() ?? 0;
        setFocusedPhotoIndex(memories.length > 0 ? targetIdx : null);
        setMode('zoomed');
      } else {
        setFocusedPhotoIndex(null);
        setMode(nextMode);
      }
    },
    [memories.length]
  );

  // MediaPipe gesture -> 3-state machine with 3-frame stability debounce
  const handleHandSnapshot = useCallback((snap: HandTrackingSnapshot) => {
    handSnapshotRef.current = snap;
    setHandSnapshot(snap);

    if (!snap.detected) {
      candidateGestureRef.current = 'none';
      candidateFramesRef.current = 0;
      if (stableGestureRef.current === 'grab') {
        setFocusedPhotoIndex(null);
        setMode('scattered');
      }
      stableGestureRef.current = 'none';
      return;
    }

    if (snap.gesture === candidateGestureRef.current) {
      candidateFramesRef.current += 1;
    } else {
      candidateGestureRef.current = snap.gesture;
      candidateFramesRef.current = 1;
    }

    // Require 3 consecutive frames for crisp, jitter-free state transitions
    if (candidateFramesRef.current < 3) return;
    const confirmed = candidateGestureRef.current;
    const prevStable = stableGestureRef.current;

    const now = performance.now();
    if (confirmed === 'fist') {
      if (prevStable !== 'fist') {
        setMode('assembled');
        setFocusedPhotoIndex(null);
      }
    } else if (confirmed === 'open_palm') {
      if (prevStable !== 'open_palm') {
        setMode('scattered');
        setFocusedPhotoIndex(null);
      }
    } else if (confirmed === 'grab') {
      if (prevStable !== 'grab') {
        const nearestIdx = nearestPhotoFnRef.current?.() ?? 0;
        setFocusedPhotoIndex(nearestIdx);
        setMode('zoomed');
      }
    } else if (confirmed === 'victory') {
      if (now - lastVictorySwitchRef.current > 1300) {
        lastVictorySwitchRef.current = now;
        setThemeId((prev) => {
          const idx = THEME_ORDER.indexOf(prev);
          return THEME_ORDER[(idx + 1) % THEME_ORDER.length];
        });
      }
    }

    if (prevStable === 'grab' && confirmed !== 'grab' && confirmed !== 'fist') {
      setFocusedPhotoIndex(null);
      setMode('scattered');
    }

    stableGestureRef.current = confirmed;
  }, []);

  const stopCamera = useCallback(() => {
    trackerRef.current?.stop(videoRef.current, overlayCanvasRef.current);
    setCameraStatus({ active: false, loading: false, error: null });
    const resetSnap: HandTrackingSnapshot = {
      detected: false,
      gesture: 'none',
      confidence: 0,
      palmX: 0,
      palmY: 0,
      handRoll: 0,
      pinchStrength: 0,
      handedness: '',
    };
    handSnapshotRef.current = resetSnap;
    setHandSnapshot(resetSnap);
  }, []);

  const toggleCamera = useCallback(async () => {
    if (cameraStatus.active || cameraStatus.loading) {
      stopCamera();
      return;
    }
    if (!videoRef.current || !overlayCanvasRef.current) return;

    setCameraStatus({ active: false, loading: true, error: null });
    try {
      if (!trackerRef.current) {
        trackerRef.current = new HandTrackerController();
      }
      await trackerRef.current.start(
        videoRef.current,
        overlayCanvasRef.current,
        handleHandSnapshot
      );
      setCameraStatus({ active: true, loading: false, error: null });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : '无法开启摄像头或加载手势模型，请检查权限后重试。';
      setCameraStatus({ active: false, loading: false, error: msg });
    }
  }, [cameraStatus.active, cameraStatus.loading, handleHandSnapshot, stopCamera]);

  useEffect(() => {
    const engine = new WinterAudioEngine();
    audioEngineRef.current = engine;

    const unlockAudio = () => {
      if (isMutedRef.current || isAudioActiveRef.current) return;
      void engine.start().then(() => {
        if (!isMutedRef.current) {
          setIsAudioActive(true);
        }
      });
    };

    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      trackerRef.current?.dispose();
      engine.dispose();
      audioEngineRef.current = null;
    };
  }, []);

  const handleToggleMute = useCallback(() => {
    const engine = audioEngineRef.current;
    if (!engine) return;
    setIsMuted((prev) => {
      const nextMuted = !prev;
      if (!nextMuted && !isAudioActiveRef.current) {
        void engine.start().then(() => {
          setIsAudioActive(true);
        });
      }
      engine.setMuted(nextMuted);
      return nextMuted;
    });
  }, []);

  useEffect(() => {
    const onCustomUpload = (e: Event) => {
      const files = (e as CustomEvent<File[]>).detail;
      if (files && files.length > 0) {
        setPendingUploadFiles(files);
      }
    };
    window.addEventListener('christmas-upload-files', onCustomUpload);
    return () => window.removeEventListener('christmas-upload-files', onCustomUpload);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'm' || e.key === 'M') {
        handleToggleMute();
      } else if (e.key === 'Escape') {
        if (focusedPhotoRef.current !== null) {
          handleSelectPhoto(null);
        } else {
          setShowGuide(false);
        }
      } else if (e.key === 'ArrowRight' && focusedPhotoRef.current !== null) {
        setFocusedPhotoIndex((prev) =>
          prev === null ? null : (prev + 1) % memories.length
        );
      } else if (e.key === 'ArrowLeft' && focusedPhotoRef.current !== null) {
        setFocusedPhotoIndex((prev) =>
          prev === null ? null : (prev - 1 + memories.length) % memories.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSelectPhoto, handleToggleMute, memories.length]);

  const handleUploadsProcessed = useCallback((newItems: PhotoMemoryItem[]) => {
    setMemories((prev) => {
      const existingUploads = prev.filter((m) => m.isUserUpload);
      const allUploads = [...newItems, ...existingUploads];
      if (allUploads.length >= 6) {
        return allUploads.slice(0, 24);
      }
      const defaults = prev.filter((m) => !m.isUserUpload);
      return [...allUploads, ...defaults].slice(0, 16);
    });
    setPendingUploadFiles([]);
    setFocusedPhotoIndex(0);
    setMode('zoomed');
  }, []);

  const uploadedCount = memories.filter((m) => m.isUserUpload).length;
  const focusedMemory =
    mode === 'zoomed' && focusedPhotoIndex !== null
      ? memories[focusedPhotoIndex] ?? null
      : null;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#05080b]">
      <ChristmasViewport
        mode={mode}
        themeId={themeId}
        focusedPhotoIndex={focusedPhotoIndex}
        onSelectPhoto={handleSelectPhoto}
        memories={memories}
        pendingUploadFiles={pendingUploadFiles}
        onUploadsProcessed={handleUploadsProcessed}
        handSnapshotRef={handSnapshotRef}
        onNearestPhotoRequestRef={nearestPhotoFnRef}
      />

      {/* Top-Left Title */}
      <header className="fixed top-6 left-7 z-20 pointer-events-none select-none">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-wide text-[#f3efe6] leading-tight">
          鎏金圣诞树 · 记忆照片云
        </h1>
        <p className="mt-1 text-xs text-[#9aa6b8] tracking-wide">
          <span>{STATE_LABELS[mode]}</span>
          <span className="mx-2 text-white/25" aria-hidden="true">·</span>
          <span>{PALETTE_THEMES[themeId].name}</span>
          <span className="mx-2 text-white/25" aria-hidden="true">·</span>
          <span className="font-mono-tabular">
            {uploadedCount > 0 ? `已上传 ${uploadedCount} 张照片` : `${memories.length} 帧影像（支持上传）`}
          </span>
        </p>
      </header>

      {/* Camera Error Notice */}
      {cameraStatus.error && (
        <div className="fixed top-6 right-6 z-30 max-w-xs rounded-xl bg-[#1a1014]/95 border border-[#b82230]/45 px-4 py-3 text-xs text-[#f3d6da] shadow-xl flex items-start justify-between gap-3">
          <span>{cameraStatus.error}</span>
          <button
            type="button"
            onClick={() => setCameraStatus((s) => ({ ...s, error: null }))}
            aria-label="关闭提示"
            className="text-[#f3d6da]/70 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Zoomed Photo Caption Bar */}
      {focusedMemory && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-30 flex items-center gap-4 px-5 py-2.5 rounded-xl bg-[#090d12]/92 border border-[#e7bd63]/35 shadow-2xl max-w-[90vw]">
          <button
            type="button"
            onClick={() =>
              setFocusedPhotoIndex((prev) =>
                prev === null ? null : (prev - 1 + memories.length) % memories.length
              )
            }
            aria-label="上一张照片"
            className="p-1.5 rounded-lg text-[#c8d2df] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="text-center min-w-[160px] sm:min-w-[220px]">
            <div className="font-display text-lg font-semibold text-[#f3efe6] leading-snug truncate">
              {focusedMemory.title}
            </div>
            <div className="text-[11px] text-[#9aa6b8] font-mono-tabular">
              {focusedMemory.dateLabel} · {focusedMemory.location}
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              setFocusedPhotoIndex((prev) =>
                prev === null ? null : (prev + 1) % memories.length
              )
            }
            aria-label="下一张照片"
            className="p-1.5 rounded-lg text-[#c8d2df] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <div className="w-px h-6 bg-white/12" />

          <button
            type="button"
            onClick={() => handleSelectPhoto(null)}
            aria-label="返回散开态"
            className="p-1.5 rounded-lg text-[#c8d2df] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Gesture & State Guide Popover */}
      {showGuide && (
        <div className="fixed bottom-24 right-6 z-30 w-84 max-w-[90vw] rounded-xl bg-[#090d12]/95 border border-white/15 p-5 shadow-2xl">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-xl font-semibold text-[#f3efe6]">
              手势与交互指南
            </h2>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              aria-label="关闭指南"
              className="p-1 rounded text-[#9aa6b8] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-2.5 text-xs text-[#c8d2df] leading-relaxed">
            <div className="flex justify-between gap-3">
              <span className="text-[#e7bd63] font-medium shrink-0">握拳</span>
              <span className="text-right">平滑收拢回到合拢态（圣诞树）</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-[#e7bd63] font-medium shrink-0">打开五指</span>
              <span className="text-right">元素散落漂浮，进入散开态</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-[#e7bd63] font-medium shrink-0">手旋转 / 移动</span>
              <span className="text-right">在散开态旋转画面并调整相机角度</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-[#e7bd63] font-medium shrink-0">抓的动作</span>
              <span className="text-right">抓住一张照片进入照片放大态</span>
            </div>
            <div className="pt-2 border-t border-white/10 text-[11px] text-[#8d99aa]">
              支持鼠标拖拽/滚轮、点击照片放大、或直接拖入图片上传至 3D 照片云。
            </div>
          </div>
        </div>
      )}

      <GestureCameraPip
        videoRef={videoRef}
        canvasRef={overlayCanvasRef}
        cameraStatus={cameraStatus}
        snapshot={handSnapshot}
        onStopCamera={stopCamera}
      />

      <ControlDock
        collapsed={dockCollapsed}
        onToggleCollapsed={() => setDockCollapsed((c) => !c)}
        mode={mode}
        onChangeMode={handleChangeMode}
        themeId={themeId}
        onChangeTheme={setThemeId}
        cameraStatus={cameraStatus}
        onToggleCamera={toggleCamera}
        onUploadFiles={(files) => setPendingUploadFiles(files)}
        uploadedCount={uploadedCount}
        isMuted={isMuted}
        isAudioActive={isAudioActive}
        onToggleMute={handleToggleMute}
        showGuide={showGuide}
        onToggleGuide={() => setShowGuide((g) => !g)}
      />
    </div>
  );
}
