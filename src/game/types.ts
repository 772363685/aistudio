export const FINISH_STEP = 10;
export const TOTAL_TILES = FINISH_STEP + 1; // 0 (start) to 10 (goal)

export type DifficultyLevel = 10 | 20 | 100;
export type OpMode = 'mixed' | 'add' | 'sub' | 'mul';
export type GameMode = 'classic' | 'dice' | 'speed';
export type BoardTheme = 'daylight' | 'sunset';
export type CameraPreset = 'overview' | 'follow' | 'top';
export type GameScreen = 'setup' | 'game' | 'over';
export type SpecialTileType = 'boost' | 'star' | 'shield';

export interface PlayerPalette {
  name: string;
  color: string;
  hex: number;
  accentHex: number;
  soft: string;
}

export const EMOJIS = [
  '🐯', '🐼', '🐸', '🦊', '🐧', '🦄',
  '🐨', '🐵', '🐰', '🐷', '🐙', '🐢',
] as const;

export const PLAYER_PALETTES: PlayerPalette[] = [
  { name: '朱红', color: '#e5484d', hex: 0xe5484d, accentHex: 0xffb3a7, soft: 'rgba(229,72,77,0.12)' },
  { name: '钴蓝', color: '#2b6cb0', hex: 0x2b6cb0, accentHex: 0x90cdf4, soft: 'rgba(43,108,176,0.12)' },
  { name: '松绿', color: '#2f855a', hex: 0x2f855a, accentHex: 0x9ae6b4, soft: 'rgba(47,133,90,0.12)' },
];

export const LEVEL_OPTIONS: Array<{ value: DifficultyLevel; title: string; desc: string }> = [
  { value: 10, title: '10 以内', desc: '1–9 加减入门' },
  { value: 20, title: '20 以内', desc: '进退位加减' },
  { value: 100, title: '100 以内', desc: '两位数心算' },
];

export const OP_OPTIONS: Array<{ value: OpMode; label: string; symbol: string }> = [
  { value: 'mixed', label: '加减混合', symbol: '＋−' },
  { value: 'add', label: '纯加法', symbol: '＋' },
  { value: 'sub', label: '纯减法', symbol: '−' },
  { value: 'mul', label: '九九乘法', symbol: '×' },
];

export const GAME_MODE_OPTIONS: Array<{ value: GameMode; label: string; desc: string }> = [
  { value: 'classic', label: '经典模式', desc: '答对 +1 格' },
  { value: 'dice', label: '骰子飞翔', desc: '答对摇 1–3 格' },
  { value: 'speed', label: '极速挑战', desc: '10 秒限时作答' },
];

export interface PlayerState {
  id: number;
  name: string;
  emoji: string;
  isAI: boolean;
  pos: number;
  right: number;
  wrong: number;
  streak: number;
  bestStreak: number;
  stars: number;
  hasShield: boolean;
  color: string;
  hex: number;
  accentHex: number;
  soft: string;
}

export interface Question {
  a: number;
  b: number;
  op: '+' | '-' | '×';
  ans: number;
  key: string;
  options: number[];
}

export interface MistakeRecord {
  playerName: string;
  playerEmoji: string;
  expr: string;
  picked: number | null;
  correct: number;
  timeout: boolean;
}

export interface GameFeedback {
  type: 'ok' | 'bad' | 'shield' | 'boost' | 'timeout';
  text: string;
  subText?: string;
  diceRoll?: number;
}

export interface MatchRecord {
  id: string;
  finishedAt: number;
  level: DifficultyLevel;
  opMode: OpMode;
  gameMode: GameMode;
  winnerName: string;
  winnerEmoji: string;
  asked: number;
  elapsedSec: number;
  players: Array<{
    name: string;
    emoji: string;
    isAI: boolean;
    pos: number;
    right: number;
    wrong: number;
    stars: number;
    bestStreak: number;
  }>;
  mistakes: MistakeRecord[];
}

export interface StoredPreferences {
  playerCount: 2 | 3;
  level: DifficultyLevel;
  opMode: OpMode;
  gameMode: GameMode;
  theme: BoardTheme;
  soundOn: boolean;
  savedPlayers: Array<{ name: string; emoji: string; isAI: boolean }>;
}

export interface LifetimeStats {
  matchesPlayed: number;
  totalQuestions: number;
  totalRight: number;
  bestStreak: number;
}

export type SceneEvent =
  | { type: 'hop'; playerId: number; from: number; to: number; seq: number }
  | { type: 'back'; playerId: number; from: number; to: number; seq: number }
  | { type: 'shake'; playerId: number; seq: number }
  | { type: 'boost'; playerId: number; tile: number; seq: number }
  | { type: 'star'; playerId: number; tile: number; seq: number }
  | { type: 'shieldBlock'; playerId: number; tile: number; seq: number }
  | { type: 'shieldPickup'; playerId: number; tile: number; seq: number }
  | { type: 'combo'; playerId: number; seq: number }
  | { type: 'dice'; value: number; seq: number }
  | { type: 'win'; playerId: number; seq: number }
  | { type: 'reset'; seq: number };

export type SceneEventInput = SceneEvent extends infer E
  ? E extends SceneEvent
    ? Omit<E, 'seq'>
    : never
  : never;
