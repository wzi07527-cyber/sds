import { CameraStatus, GestureType, HandTrackingSnapshot } from '../types/christmas';

interface GestureCameraPipProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  cameraStatus: CameraStatus;
  snapshot: HandTrackingSnapshot;
  onStopCamera: () => void;
}

const GESTURE_LABELS: Record<GestureType, string> = {
  none: '等待手势 · 移动或旋转手掌',
  fist: '握拳 · 回到合拢态',
  open_palm: '打开五指 · 进入散开态',
  grab: '抓取动作 · 进入照片放大态',
  victory: '双指胜利 · 切换辉光色调',
};

export default function GestureCameraPip({
  videoRef,
  canvasRef,
  cameraStatus,
  snapshot,
  onStopCamera,
}: GestureCameraPipProps) {
  const visible = cameraStatus.active || cameraStatus.loading;

  return (
    <div
      className={`fixed left-5 bottom-24 z-20 transition-all duration-200 ${
        visible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 translate-y-3 pointer-events-none'
      }`}
    >
      <div className="w-56 rounded-xl overflow-hidden bg-[#090d12]/92 border border-[#e7bd63]/30 shadow-2xl">
        <div className="relative w-56 h-36 bg-[#06090c]">
          <video
            ref={videoRef}
            playsInline
            muted
            className="w-full h-full object-cover -scale-x-100 opacity-75"
          />
          <canvas
            ref={canvasRef}
            width={224}
            height={144}
            className="absolute inset-0 w-full h-full pointer-events-none"
          />
          {cameraStatus.loading && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#05080b]/85 text-xs text-[#d8e4f0]">
              正在加载手势模型...
            </div>
          )}
          <button
            type="button"
            onClick={onStopCamera}
            aria-label="关闭摄像头"
            className="absolute top-2 right-2 px-2 py-0.5 rounded bg-[#090d12]/85 border border-white/15 text-[11px] text-[#d8e4f0] hover:text-white hover:border-white/30 transition-colors cursor-pointer"
          >
            关闭
          </button>
        </div>

        <div className="px-3 py-2 border-t border-white/10 flex flex-col gap-0.5">
          <div className="text-xs font-medium text-[#f3efe6] truncate">
            {snapshot.detected ? GESTURE_LABELS[snapshot.gesture] : '请将手掌置于镜头前'}
          </div>
          <div className="text-[11px] text-[#8d99aa] font-mono-tabular">
            {snapshot.detected
              ? `旋转 ${Math.round((snapshot.handRoll * 180) / Math.PI)}° · 置信度 ${Math.round(snapshot.confidence * 100)}%`
              : '握拳 / 五指张开 / 手旋转 / 抓取'}
          </div>
        </div>
      </div>
    </div>
  );
}
