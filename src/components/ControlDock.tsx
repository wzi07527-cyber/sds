import { useRef } from 'react';
import {
  Camera,
  CameraOff,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  ImagePlus,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  CameraStatus,
  PALETTE_THEMES,
  PaletteThemeId,
  SceneMode,
} from '../types/christmas';

interface ControlDockProps {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  mode: SceneMode;
  onChangeMode: (mode: SceneMode) => void;
  themeId: PaletteThemeId;
  onChangeTheme: (id: PaletteThemeId) => void;
  cameraStatus: CameraStatus;
  onToggleCamera: () => void;
  onUploadFiles: (files: File[]) => void;
  uploadedCount: number;
  isMuted: boolean;
  isAudioActive: boolean;
  onToggleMute: () => void;
  showGuide: boolean;
  onToggleGuide: () => void;
}

const MODE_OPTIONS: { id: SceneMode; label: string }[] = [
  { id: 'assembled', label: '合拢态' },
  { id: 'scattered', label: '散开态' },
  { id: 'zoomed', label: '照片放大态' },
];

const THEME_IDS: PaletteThemeId[] = ['imperial', 'crimson', 'emerald', 'champagne'];

export default function ControlDock({
  collapsed,
  onToggleCollapsed,
  mode,
  onChangeMode,
  themeId,
  onChangeTheme,
  cameraStatus,
  onToggleCamera,
  onUploadFiles,
  uploadedCount,
  isMuted,
  isAudioActive,
  onToggleMute,
  showGuide,
  onToggleGuide,
}: ControlDockProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length > 0) {
      onUploadFiles(files);
    }
    e.target.value = '';
  };

  return (
    <div
      className={`fixed left-1/2 -translate-x-1/2 bottom-5 z-30 flex flex-col items-center transition-transform duration-300 ease-out max-w-[95vw] ${
        collapsed ? 'translate-y-[calc(100%-34px)]' : 'translate-y-0'
      }`}
    >
      <button
        type="button"
        onClick={onToggleCollapsed}
        className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-t-lg bg-[#090d12]/92 border border-b-0 border-white/12 text-xs text-[#c8d2df] hover:text-[#f3efe6] transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        {collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" />
            <span>展开控制 (H)</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" />
            <span>收起面板 (H)</span>
          </>
        )}
      </button>

      <div className="flex flex-wrap sm:flex-nowrap items-center justify-center gap-3 px-4 py-2.5 rounded-xl bg-[#090d12]/92 border border-white/12 shadow-2xl">
        {/* Camera / MediaPipe Hand Tracking */}
        <button
          type="button"
          onClick={onToggleCamera}
          disabled={cameraStatus.loading}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            cameraStatus.active
              ? 'bg-[#e7bd63] text-[#090d12] hover:bg-[#f0cc7c]'
              : 'bg-white/8 text-[#f3efe6] border border-white/12 hover:bg-white/14'
          }`}
        >
          {cameraStatus.active ? (
            <>
              <CameraOff className="w-4 h-4" />
              <span>关闭手势</span>
            </>
          ) : (
            <>
              <Camera className="w-4 h-4" />
              <span>{cameraStatus.loading ? '启动中...' : '手势识别'}</span>
            </>
          )}
        </button>

        <div className="hidden sm:block w-px h-6 bg-white/12 shrink-0" />

        {/* 3-State Switcher */}
        <div
          role="group"
          aria-label="圣诞树状态切换"
          className="flex items-center gap-1 p-1 rounded-lg bg-white/6 border border-white/8 shrink-0"
        >
          {MODE_OPTIONS.map((opt) => {
            const active = mode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeMode(opt.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#e7bd63] text-[#090d12]'
                    : 'text-[#c2ccd8] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="hidden sm:block w-px h-6 bg-white/12 shrink-0" />

        {/* Palette Variations */}
        <div className="flex items-center gap-2 shrink-0" aria-label="辉光色调">
          {THEME_IDS.map((id) => {
            const theme = PALETTE_THEMES[id];
            const selected = themeId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeTheme(id)}
                title={theme.name}
                aria-label={theme.name}
                className={`w-6 h-6 rounded-full transition-transform cursor-pointer shrink-0 ${
                  selected
                    ? 'ring-2 ring-[#f3efe6] ring-offset-2 ring-offset-[#090d12] scale-110'
                    : 'opacity-75 hover:opacity-100 hover:scale-105'
                }`}
                style={{ backgroundColor: theme.swatch }}
              />
            );
          })}
        </div>

        <div className="hidden sm:block w-px h-6 bg-white/12 shrink-0" />

        {/* Prominent Upload Photos Action */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#a81c28] text-[#fff8ee] hover:bg-[#bd2330] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <ImagePlus className="w-4 h-4 text-[#f5d27e]" />
          <span>
            {uploadedCount > 0 ? `上传照片 (${uploadedCount})` : '上传照片'}
          </span>
        </button>

        {/* Ambient Winter Music Mute Toggle */}
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={isMuted ? '取消静音并播放《初雪》' : '静音《初雪》背景音乐'}
          title={isMuted ? '开启 EXO《初雪》(M)' : '静音 EXO《初雪》(M)'}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            !isMuted && isAudioActive
              ? 'bg-[#e7bd63]/20 text-[#f5d27e] border border-[#e7bd63]/40 hover:bg-[#e7bd63]/30'
              : 'bg-white/8 text-[#c8d2df] border border-white/12 hover:text-white'
          }`}
        >
          {isMuted ? (
            <>
              <VolumeX className="w-4 h-4 text-[#9aa6b8]" />
              <span className="hidden md:inline">已静音</span>
            </>
          ) : (
            <>
              <Volume2 className="w-4 h-4 text-[#e7bd63]" />
              <span className="hidden md:inline">
                {isAudioActive ? '初雪' : '播放初雪'}
              </span>
            </>
          )}
        </button>

        {/* Guide Popover */}
        <button
          type="button"
          onClick={onToggleGuide}
          aria-label="手势与操作指南"
          className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            showGuide
              ? 'bg-white/20 text-white border border-white/25'
              : 'bg-white/8 text-[#c8d2df] border border-white/12 hover:text-white'
          }`}
        >
          <HelpCircle className="w-4 h-4" />
          <span className="hidden md:inline">操作指南</span>
        </button>
      </div>
    </div>
  );
}
