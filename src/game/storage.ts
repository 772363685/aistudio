import { LifetimeStats, MatchRecord, StoredPreferences } from './types';

const PREFS_KEY = 'math_flight_3d_prefs_v1';
const HISTORY_KEY = 'math_flight_3d_history_v1';
const STATS_KEY = 'math_flight_3d_stats_v1';
const MAX_HISTORY = 16;

export const DEFAULT_PREFS: StoredPreferences = {
  playerCount: 2,
  level: 20,
  opMode: 'mixed',
  gameMode: 'classic',
  theme: 'daylight',
  soundOn: true,
  savedPlayers: [
    { name: '玩家 1', emoji: '🐯', isAI: false },
    { name: '玩家 2', emoji: '🐼', isAI: false },
    { name: '玩家 3', emoji: '🦊', isAI: false },
  ],
};

export const DEFAULT_STATS: LifetimeStats = {
  matchesPlayed: 0,
  totalQuestions: 0,
  totalRight: 0,
  bestStreak: 0,
};

export function loadPreferences(): StoredPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<StoredPreferences>;
    return {
      ...DEFAULT_PREFS,
      ...parsed,
      savedPlayers:
        Array.isArray(parsed.savedPlayers) && parsed.savedPlayers.length >= 2
          ? parsed.savedPlayers.slice(0, 3)
          : DEFAULT_PREFS.savedPlayers,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePreferences(prefs: StoredPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export function loadHistory(): MatchRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendHistory(record: MatchRecord): MatchRecord[] {
  const prev = loadHistory();
  const next = [record, ...prev].slice(0, MAX_HISTORY);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function clearHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // ignore
  }
}

export function loadStats(): LifetimeStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return DEFAULT_STATS;
    return { ...DEFAULT_STATS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_STATS;
  }
}

export function updateStatsFromMatch(record: MatchRecord): LifetimeStats {
  const prev = loadStats();
  const totalRight = record.players.reduce((s, p) => s + p.right, 0);
  const totalAsked = record.players.reduce((s, p) => s + p.right + p.wrong, 0);
  const bestStreak = Math.max(
    prev.bestStreak,
    ...record.players.map((p) => p.bestStreak),
  );
  const next: LifetimeStats = {
    matchesPlayed: prev.matchesPlayed + 1,
    totalQuestions: prev.totalQuestions + totalAsked,
    totalRight: prev.totalRight + totalRight,
    bestStreak,
  };
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function resetAllStats(): void {
  try {
    localStorage.removeItem(STATS_KEY);
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // ignore
  }
}
