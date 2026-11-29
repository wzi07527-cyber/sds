export type SceneMode = 'assembled' | 'scattered' | 'zoomed';

export type PaletteThemeId = 'imperial' | 'crimson' | 'emerald' | 'champagne';

export type GestureType = 'none' | 'fist' | 'open_palm' | 'grab' | 'victory';

export interface PaletteTheme {
  id: PaletteThemeId;
  name: string;
  swatch: string;
  primaryGreenHex: number;
  secondaryGreenHex: number;
  goldHex: number;
  crimsonHex: number;
  sparkleHex: number;
}

export const PALETTE_THEMES: Record<PaletteThemeId, PaletteTheme> = {
  imperial: {
    id: 'imperial',
    name: '金碧松红',
    swatch: '#e2b659',
    primaryGreenHex: 0x1a422e,
    secondaryGreenHex: 0x26593e,
    goldHex: 0xe7bd63,
    crimsonHex: 0xa81c28,
    sparkleHex: 0xfff1c4,
  },
  crimson: {
    id: 'crimson',
    name: '绯红鎏金',
    swatch: '#b82230',
    primaryGreenHex: 0x163827,
    secondaryGreenHex: 0x224f38,
    goldHex: 0xebb959,
    crimsonHex: 0xc42130,
    sparkleHex: 0xffe4b5,
  },
  emerald: {
    id: 'emerald',
    name: '哑光森绿',
    swatch: '#265c40',
    primaryGreenHex: 0x17442d,
    secondaryGreenHex: 0x2d6b4a,
    goldHex: 0xdcb25c,
    crimsonHex: 0x991b26,
    sparkleHex: 0xf7ebd2,
  },
  champagne: {
    id: 'champagne',
    name: '流光香槟',
    swatch: '#f2d388',
    primaryGreenHex: 0x1c3d2d,
    secondaryGreenHex: 0x2b5740,
    goldHex: 0xf2cf7e,
    crimsonHex: 0x9e212b,
    sparkleHex: 0xffffff,
  },
};

export interface PhotoMemoryItem {
  id: string;
  title: string;
  dateLabel: string;
  location: string;
  isUserUpload?: boolean;
}

export interface HandTrackingSnapshot {
  detected: boolean;
  gesture: GestureType;
  confidence: number;
  palmX: number;
  palmY: number;
  handRoll: number;
  pinchStrength: number;
  handedness: string;
}

export interface CameraStatus {
  active: boolean;
  loading: boolean;
  error: string | null;
}
