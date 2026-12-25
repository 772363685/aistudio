import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  History,
  Moon,
  RotateCcw,
  Settings,
  Shield,
  Star,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BoardScene3D } from './components/BoardScene3D';
import { HistoryDrawer } from './components/HistoryDrawer';
import { QuizDock } from './components/QuizDock';
import { SetupDock } from './components/SetupDock';
import { VictoryModal } from './components/VictoryModal';
import {
  generateSpecialTiles,
  makeQuestion,
  pickAIAnswer,
  rollDiceSteps,
} from './game/math';
import { sound } from './game/sound';
import {
  appendHistory,
  clearHistory,
  loadHistory,
  loadPreferences,
  loadStats,
  resetAllStats,
  savePreferences,
  updateStatsFromMatch,
} from './game/storage';
import {
  BoardTheme,
  CameraPreset,
  DifficultyLevel,
  EMOJIS,
  FINISH_STEP,
  GameFeedback,
  GameMode,
  GameScreen,
  LifetimeStats,
  MatchRecord,
  MistakeRecord,
  OpMode,
  PLAYER_PALETTES,
  PlayerState,
  Question,
  SceneEvent,
  SceneEventInput,
  SpecialTileType,
} from './game/types';

const SPEED_LIMIT_SEC = 10;

function createPlayers(
  count: 2 | 3,
  saved: Array<{ name: string; emoji: string; isAI: boolean }>,
): PlayerState[] {
  const list: PlayerState[] = [];
  for (let i = 0; i < count; i++) {
    const pal = PLAYER_PALETTES[i % PLAYER_PALETTES.length];
    const preset = saved[i];
    const fallbackEmoji = EMOJIS[i % EMOJIS.length];
    list.push({
      id: i,
      name: preset?.name || `玩家 ${i + 1}`,
      emoji: preset?.emoji || fallbackEmoji,
      isAI: i > 0 ? Boolean(preset?.isAI) : false,
      pos: 0,
      right: 0,
      wrong: 0,
      streak: 0,
      bestStreak: 0,
      stars: 0,
      hasShield: false,
      color: pal.color,
      hex: pal.hex,
      accentHex: pal.accentHex,
      soft: pal.soft,
    });
  }
  return list;
}

const OP_SHORT: Record<OpMode, string> = {
  mixed: '加减',
  add: '加法',
  sub: '减法',
  mul: '乘法',
};

const MODE_SHORT: Record<GameMode, string> = {
  classic: '经典',
  dice: '骰子',
  speed: '极速',
};

export default function App() {
  const initialPrefs = useMemo(() => loadPreferences(), []);

  const [screen, setScreen] = useState<GameScreen>('setup');
  const [playerCount, setPlayerCount] = useState<2 | 3>(initialPrefs.playerCount);
  const [level, setLevel] = useState<DifficultyLevel>(initialPrefs.level);
  const [opMode, setOpMode] = useState<OpMode>(initialPrefs.opMode);
  const [gameMode, setGameMode] = useState<GameMode>(initialPrefs.gameMode);
  const [theme, setTheme] = useState<BoardTheme>(initialPrefs.theme);
  const [soundOn, setSoundOn] = useState<boolean>(initialPrefs.soundOn);

  const [players, setPlayers] = useState<PlayerState[]>(() =>
    createPlayers(initialPrefs.playerCount, initialPrefs.savedPlayers),
  );
  const [specialTiles, setSpecialTiles] = useState<Record<number, SpecialTileType>>(() =>
    generateSpecialTiles(),
  );

  const [turnIndex, setTurnIndex] = useState(0);
  const [asked, setAsked] = useState(0);
  const [question, setQuestion] = useState<Question>(() =>
    makeQuestion(initialPrefs.level, initialPrefs.opMode, []),
  );
  const [feedback, setFeedback] = useState<GameFeedback | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [locked, setLocked] = useState(false);
  const [mistakes, setMistakes] = useState<MistakeRecord[]>([]);
  const [winner, setWinner] = useState<PlayerState | null>(null);

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [resetCamSeq, setResetCamSeq] = useState(0);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const [timeLeft, setTimeLeft] = useState<number>(SPEED_LIMIT_SEC);
  const [history, setHistory] = useState<MatchRecord[]>(() => loadHistory());
  const [stats, setStats] = useState<LifetimeStats>(() => loadStats());

  const [lastEvent, setLastEvent] = useState<SceneEvent | null>(null);
  const eventSeqRef = useRef(0);
  const recentRef = useRef<string[]>([]);
  const timersRef = useRef<number[]>([]);
  const startedAtRef = useRef<number>(0);
  const endedAtRef = useRef<number>(0);
  const lastTickSecRef = useRef<number>(SPEED_LIMIT_SEC);

  const emitEvent = useCallback((ev: SceneEventInput) => {
    eventSeqRef.current += 1;
    setLastEvent({ ...ev, seq: eventSeqRef.current } as SceneEvent);
  }, []);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  // Sync audio preference
  useEffect(() => {
    sound.on = soundOn;
  }, [soundOn]);

  // Persist user preferences in localStorage
  useEffect(() => {
    savePreferences({
      playerCount,
      level,
      opMode,
      gameMode,
      theme,
      soundOn,
      savedPlayers: players.map((p) => ({
        name: p.name,
        emoji: p.emoji,
        isAI: p.isAI,
      })),
    });
  }, [playerCount, level, opMode, gameMode, theme, soundOn, players]);

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  const current = players[turnIndex] || players[0];

  const displayName = (p: PlayerState | undefined) => {
    if (!p) return '';
    return p.name.trim() || `玩家 ${p.id + 1}`;
  };

  const ranked = useMemo(() => {
    return [...players].sort((a, b) => {
      if (b.pos !== a.pos) return b.pos - a.pos;
      if (b.right !== a.right) return b.right - a.right;
      if (b.stars !== a.stars) return b.stars - a.stars;
      return a.id - b.id;
    });
  }, [players]);

  const elapsedText = useMemo(() => {
    if (!startedAtRef.current || !endedAtRef.current) return '—';
    const sec = Math.max(1, Math.round((endedAtRef.current - startedAtRef.current) / 1000));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m > 0 ? `${m} 分 ${s} 秒` : `${s} 秒`;
  }, [winner]);

  const nextQuestion = useCallback(
    (lv: DifficultyLevel, op: OpMode) => {
      const q = makeQuestion(lv, op, recentRef.current);
      recentRef.current = [...recentRef.current.slice(-14), q.key];
      setQuestion(q);
      setPicked(null);
      setTimeLeft(SPEED_LIMIT_SEC);
      lastTickSecRef.current = SPEED_LIMIT_SEC;
    },
    [],
  );

  // Finish turn and check win condition
  const finishTurn = useCallback(
    (updatedPlayers: PlayerState[], reachedGoal: PlayerState | null, totalAsked: number, curMistakes: MistakeRecord[]) => {
      setFeedback(null);
      setPicked(null);
      setLocked(false);

      if (reachedGoal) {
        endedAtRef.current = Date.now();
        setWinner(reachedGoal);
        setScreen('over');
        sound.win();
        emitEvent({ type: 'win', playerId: reachedGoal.id });

        const elapsedSec = Math.max(
          1,
          Math.round((endedAtRef.current - startedAtRef.current) / 1000),
        );
        const record: MatchRecord = {
          id: `${Date.now()}`,
          finishedAt: endedAtRef.current,
          level,
          opMode,
          gameMode,
          winnerName: displayName(reachedGoal),
          winnerEmoji: reachedGoal.emoji,
          asked: totalAsked,
          elapsedSec,
          players: updatedPlayers.map((p) => ({
            name: displayName(p),
            emoji: p.emoji,
            isAI: p.isAI,
            pos: p.pos,
            right: p.right,
            wrong: p.wrong,
            stars: p.stars,
            bestStreak: p.bestStreak,
          })),
          mistakes: curMistakes,
        };
        setHistory(appendHistory(record));
        setStats(updateStatsFromMatch(record));
        return;
      }

      setTurnIndex((prev) => (prev + 1) % updatedPlayers.length);
      nextQuestion(level, opMode);
    },
    [emitEvent, gameMode, level, nextQuestion, opMode],
  );

  // Resolve player answer or timeout
  const submitAnswer = useCallback(
    (opt: number | null, isTimeout = false) => {
      if (locked || feedback || screen !== 'game') return;
      const curPlayer = players[turnIndex];
      if (!curPlayer) return;

      sound.ensure();
      setLocked(true);
      setPicked(opt);
      const nextAsked = asked + 1;
      setAsked(nextAsked);

      const isRight = !isTimeout && opt === question.ans;
      const nextPlayers = players.map((p) => ({ ...p }));
      const target = nextPlayers[turnIndex];
      let nextMistakes = mistakes;

      if (isRight) {
        target.right += 1;
        target.streak += 1;
        target.bestStreak = Math.max(target.bestStreak, target.streak);

        let steps = 1;
        let diceRoll: number | undefined;
        if (gameMode === 'dice') {
          steps = rollDiceSteps();
          diceRoll = steps;
          sound.diceRoll();
          emitEvent({ type: 'dice', value: steps });
        } else {
          sound.correct();
        }

        const startPos = target.pos;
        let endPos = Math.min(FINISH_STEP, startPos + steps);
        const extras: string[] = [];

        // Check special tile landed on
        const landedSpecial = specialTiles[endPos];
        let triggerBoost = false;
        let triggerStar = false;
        let triggerShield = false;

        if (landedSpecial === 'boost' && endPos < FINISH_STEP) {
          endPos = Math.min(FINISH_STEP, endPos + 1);
          triggerBoost = true;
          extras.push('踩中加速格 +1');
        } else if (landedSpecial === 'star') {
          target.stars += 1;
          triggerStar = true;
          extras.push('获得星奖励 ⭐');
        } else if (landedSpecial === 'shield' && !target.hasShield) {
          target.hasShield = true;
          triggerShield = true;
          extras.push('获得护盾 🛡');
        }

        // 3-streak combo bonus!
        let triggerCombo = false;
        if (target.streak > 0 && target.streak % 3 === 0 && endPos < FINISH_STEP) {
          endPos = Math.min(FINISH_STEP, endPos + 1);
          triggerCombo = true;
          extras.push(`${target.streak} 连击奖励 +1`);
        }

        target.pos = endPos;
        setPlayers(nextPlayers);

        const moveDelay = gameMode === 'dice' ? 680 : 120;
        schedule(() => {
          sound.step();
          emitEvent({ type: 'hop', playerId: target.id, from: startPos, to: endPos });
        }, moveDelay);

        if (triggerBoost) {
          schedule(() => {
            sound.boost();
            emitEvent({ type: 'boost', playerId: target.id, tile: endPos });
          }, moveDelay + 240);
        }
        if (triggerStar) {
          schedule(() => {
            sound.star();
            emitEvent({ type: 'star', playerId: target.id, tile: endPos });
          }, moveDelay + 240);
        }
        if (triggerShield) {
          schedule(() => {
            sound.shield();
            emitEvent({ type: 'shieldPickup', playerId: target.id, tile: endPos });
          }, moveDelay + 240);
        }
        if (triggerCombo) {
          schedule(() => {
            sound.boost();
            emitEvent({ type: 'combo', playerId: target.id });
          }, moveDelay + 340);
        }

        setFeedback({
          type: triggerBoost ? 'boost' : 'ok',
          text: `答对啦，${displayName(target)} 前进 ${endPos - startPos} 格`,
          subText: extras.length > 0 ? extras.join(' · ') : undefined,
          diceRoll,
        });

        const reached = target.pos >= FINISH_STEP ? target : null;
        schedule(() => finishTurn(nextPlayers, reached, nextAsked, nextMistakes), gameMode === 'dice' ? 1680 : 1080);
      } else {
        target.wrong += 1;
        target.streak = 0;

        nextMistakes = [
          ...mistakes,
          {
            playerName: displayName(target),
            playerEmoji: target.emoji,
            expr: `${question.a} ${question.op} ${question.b}`,
            picked: opt,
            correct: question.ans,
            timeout: isTimeout,
          },
        ];
        setMistakes(nextMistakes);

        if (target.hasShield) {
          target.hasShield = false;
          setPlayers(nextPlayers);
          sound.shieldBlock();
          emitEvent({ type: 'shieldBlock', playerId: target.id, tile: target.pos });
          setFeedback({
            type: 'shield',
            text: `护盾抵消退格`,
            subText: `正确答案是 ${question.ans}`,
          });
        } else {
          const fromPos = target.pos;
          const toPos = Math.max(0, fromPos - 1);
          target.pos = toPos;
          setPlayers(nextPlayers);
          sound.wrong();
          schedule(() => {
            if (toPos < fromPos) {
              sound.back();
              emitEvent({ type: 'back', playerId: target.id, from: fromPos, to: toPos });
            } else {
              emitEvent({ type: 'shake', playerId: target.id });
            }
          }, 120);
          setFeedback({
            type: isTimeout ? 'timeout' : 'bad',
            text: isTimeout ? `时间到，退后 1 格` : `答错了，退后 1 格`,
            subText: `正确答案是 ${question.ans}`,
          });
        }

        schedule(() => finishTurn(nextPlayers, null, nextAsked, nextMistakes), 1320);
      }
    },
    [asked, emitEvent, feedback, finishTurn, gameMode, locked, mistakes, players, question, schedule, screen, specialTiles, turnIndex],
  );

  // Speed Rush countdown
  useEffect(() => {
    if (screen !== 'game' || gameMode !== 'speed' || feedback || locked) return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        const next = Math.max(0, prev - 0.1);
        const ceilSec = Math.ceil(next);
        if (ceilSec <= 3 && ceilSec >= 1 && ceilSec < lastTickSecRef.current) {
          lastTickSecRef.current = ceilSec;
          sound.tick();
        }
        if (next <= 0) {
          window.clearInterval(id);
          window.setTimeout(() => submitAnswer(null, true), 0);
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [feedback, gameMode, locked, screen, submitAnswer, asked]);

  // AI auto-play turn
  useEffect(() => {
    if (screen !== 'game' || feedback || locked) return;
    if (!current?.isAI) return;
    const thinkMs = 950 + Math.random() * 650;
    const id = window.setTimeout(() => {
      const choice = pickAIAnswer(question, level);
      submitAnswer(choice, false);
    }, thinkMs);
    return () => window.clearTimeout(id);
  }, [current, feedback, level, locked, question, screen, submitAnswer]);

  // Keyboard shortcuts (1-4 answer, H toggle dock, R reset camera)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        if (screen === 'game') setDockCollapsed((v) => !v);
        return;
      }
      if (e.key === 'r' || e.key === 'R') {
        setResetCamSeq((n) => n + 1);
        return;
      }
      if (screen === 'game' && !feedback && !locked && !current?.isAI) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < question.options.length) {
          submitAnswer(question.options[idx], false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [current, feedback, locked, question.options, screen, submitAnswer]);

  // Setup handlers
  const handleSetCount = (count: 2 | 3) => {
    sound.click();
    setPlayerCount(count);
    setPlayers((prev) => {
      const next = prev.slice(0, count);
      while (next.length < count) {
        const idx = next.length;
        const pal = PLAYER_PALETTES[idx % PLAYER_PALETTES.length];
        const used = new Set(next.map((p) => p.emoji));
        const freeEmoji = EMOJIS.find((e) => !used.has(e)) || EMOJIS[idx % EMOJIS.length];
        next.push({
          id: idx,
          name: `玩家 ${idx + 1}`,
          emoji: freeEmoji,
          isAI: false,
          pos: 0,
          right: 0,
          wrong: 0,
          streak: 0,
          bestStreak: 0,
          stars: 0,
          hasShield: false,
          color: pal.color,
          hex: pal.hex,
          accentHex: pal.accentHex,
          soft: pal.soft,
        });
      }
      return next;
    });
  };

  const handleSetLevel = (lv: DifficultyLevel) => {
    sound.click();
    setLevel(lv);
  };

  const handleSetOpMode = (op: OpMode) => {
    sound.click();
    setOpMode(op);
  };

  const handleSetGameMode = (mode: GameMode) => {
    sound.click();
    setGameMode(mode);
  };

  const handleCycleEmoji = (idx: number) => {
    sound.click();
    setPlayers((prev) => {
      const next = prev.map((p) => ({ ...p }));
      const target = next[idx];
      if (!target) return prev;
      const used = new Set(next.map((p) => p.emoji));
      const curPos = EMOJIS.indexOf(target.emoji as (typeof EMOJIS)[number]);
      for (let step = 1; step <= EMOJIS.length; step++) {
        const cand = EMOJIS[(curPos + step) % EMOJIS.length];
        if (!used.has(cand)) {
          target.emoji = cand;
          return next;
        }
      }
      target.emoji = EMOJIS[(curPos + 1) % EMOJIS.length];
      return next;
    });
  };

  const handleUpdateName = (idx: number, name: string) => {
    setPlayers((prev) => prev.map((p, i) => (i === idx ? { ...p, name } : p)));
  };

  const handleToggleAI = (idx: number) => {
    sound.click();
    setPlayers((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, isAI: !p.isAI } : p)),
    );
  };

  const startGame = () => {
    sound.ensure();
    clearAllTimers();
    const freshSpecials = generateSpecialTiles();
    setSpecialTiles(freshSpecials);
    setPlayers((prev) =>
      prev.map((p) => ({
        ...p,
        pos: 0,
        right: 0,
        wrong: 0,
        streak: 0,
        bestStreak: 0,
        stars: 0,
        hasShield: false,
      })),
    );
    setTurnIndex(0);
    setAsked(0);
    setMistakes([]);
    setFeedback(null);
    setPicked(null);
    setLocked(false);
    setWinner(null);
    setDockCollapsed(false);
    recentRef.current = [];
    startedAtRef.current = Date.now();
    endedAtRef.current = 0;
    setScreen('game');
    nextQuestion(level, opMode);
    emitEvent({ type: 'reset' });
    sound.start();
  };

  const backToSetup = () => {
    sound.click();
    clearAllTimers();
    setFeedback(null);
    setPicked(null);
    setLocked(false);
    setWinner(null);
    setPlayers((prev) =>
      prev.map((p) => ({
        ...p,
        pos: 0,
        right: 0,
        wrong: 0,
        streak: 0,
        bestStreak: 0,
        stars: 0,
        hasShield: false,
      })),
    );
    setScreen('setup');
    emitEvent({ type: 'reset' });
  };

  const dark = theme === 'sunset';
  const topChipCls = dark
    ? 'bg-[#1a1f36]/92 border-white/12 text-slate-200 hover:bg-[#252c4a]'
    : 'bg-[#fffdf9]/92 border-slate-900/10 text-slate-700 hover:bg-white';

  return (
    <div className={`relative h-full w-full overflow-hidden ${dark ? 'bg-[#1e2246]' : 'bg-[#eaf0f6]'}`}>
      {/* Full-viewport dedicated Three.js mount */}
      <BoardScene3D
        players={players}
        turnIndex={turnIndex}
        screen={screen}
        theme={theme}
        cameraPreset={cameraPreset}
        resetCamSeq={resetCamSeq}
        specialTiles={specialTiles}
        lastEvent={lastEvent}
      />

      {/* Minimal Top Bar */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-3 px-3 pt-3 sm:px-5 sm:pt-4">
        <div
          className={`pointer-events-auto flex min-w-0 items-center gap-2.5 rounded-xl border px-3 py-2 shadow-sm ${topChipCls}`}
        >
          <span className="text-sm font-black tracking-tight whitespace-nowrap sm:text-base">
            口算飞行棋
          </span>
          <span className={`hidden text-xs sm:inline ${dark ? 'text-slate-400' : 'text-slate-400'}`} aria-hidden="true">
            ·
          </span>
          <span className={`hidden text-xs font-medium whitespace-nowrap sm:inline ${dark ? 'text-slate-300' : 'text-slate-500'}`}>
            {level} 以内 · {OP_SHORT[opMode]} · {MODE_SHORT[gameMode]}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !soundOn;
              setSoundOn(next);
              sound.on = next;
              if (next) {
                sound.ensure();
                sound.click();
              }
            }}
            aria-label={soundOn ? '关闭音效' : '打开音效'}
            title={soundOn ? '关闭音效' : '打开音效'}
            className={`flex h-9 w-9 items-center justify-center rounded-xl border shadow-sm transition-colors cursor-pointer ${topChipCls}`}
          >
            {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 opacity-60" />}
          </button>

          <button
            type="button"
            onClick={() => {
              sound.click();
              setTheme((t) => (t === 'daylight' ? 'sunset' : 'daylight'));
            }}
            aria-label={dark ? '切换到阳光木桌主题' : '切换到晚霞星空主题'}
            title={dark ? '阳光木桌' : '晚霞星空'}
            className={`flex h-9 w-9 items-center justify-center rounded-xl border shadow-sm transition-colors cursor-pointer ${topChipCls}`}
          >
            {dark ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              sound.click();
              setResetCamSeq((n) => n + 1);
            }}
            aria-label="重置视角"
            title="重置视角 (R)"
            className={`flex h-9 w-9 items-center justify-center rounded-xl border shadow-sm transition-colors cursor-pointer ${topChipCls}`}
          >
            <Camera className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              sound.click();
              setShowHistory(true);
            }}
            aria-label="历史战绩"
            title="历史战绩"
            className={`flex h-9 w-9 items-center justify-center rounded-xl border shadow-sm transition-colors cursor-pointer ${topChipCls}`}
          >
            <History className="h-4 w-4" />
          </button>

          {screen !== 'setup' && (
            <>
              <button
                type="button"
                onClick={startGame}
                aria-label="重新开始"
                title="重新开始"
                className={`flex h-9 w-9 items-center justify-center rounded-xl border shadow-sm transition-colors cursor-pointer ${topChipCls}`}
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={backToSetup}
                aria-label="返回设置"
                title="返回设置"
                className={`flex h-9 w-9 items-center justify-center rounded-xl border shadow-sm transition-colors cursor-pointer ${topChipCls}`}
              >
                <Settings className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </header>

      {/* Compact live scoreboard strip during active game */}
      {screen === 'game' && (
        <div className="pointer-events-none fixed inset-x-0 top-14 z-20 flex justify-center px-3 sm:top-[60px]">
          <div
            className={`pointer-events-auto flex max-w-full items-center gap-3 overflow-x-auto rounded-xl border px-3 py-1.5 text-xs shadow-sm ${
              dark
                ? 'border-white/10 bg-[#1a1f36]/90 text-slate-200'
                : 'border-slate-900/10 bg-[#fffdf9]/90 text-slate-700'
            }`}
          >
            {players.map((p, idx) => {
              const isTurn = idx === turnIndex;
              return (
                <div
                  key={p.id}
                  className={`flex shrink-0 items-center gap-1.5 tabular-nums ${
                    isTurn ? 'font-extrabold' : 'opacity-75'
                  }`}
                >
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: p.color }}
                  />
                  <span>{p.emoji}</span>
                  <span className="max-w-[72px] truncate">{displayName(p)}</span>
                  <span className="font-bold">{p.pos}/10</span>
                  {p.hasShield && <Shield className="h-3 w-3 text-sky-500" />}
                  {p.stars > 0 && (
                    <span className="inline-flex items-center gap-0.5 text-amber-500">
                      <Star className="h-3 w-3 fill-current" />
                      {p.stars}
                    </span>
                  )}
                  <span className="text-[11px] text-emerald-600">✔{p.right}</span>
                  <span className="text-[11px] text-rose-500">✘{p.wrong}</span>
                  {idx < players.length - 1 && (
                    <span className="ml-1.5 opacity-30" aria-hidden="true">|</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Bottom Setup Console */}
      {screen === 'setup' && (
        <SetupDock
          theme={theme}
          playerCount={playerCount}
          level={level}
          opMode={opMode}
          gameMode={gameMode}
          players={players}
          onSetCount={handleSetCount}
          onSetLevel={handleSetLevel}
          onSetOpMode={handleSetOpMode}
          onSetGameMode={handleSetGameMode}
          onCycleEmoji={handleCycleEmoji}
          onUpdateName={handleUpdateName}
          onToggleAI={handleToggleAI}
          onStart={startGame}
        />
      )}

      {/* Bottom Gameplay Quiz Dock */}
      {screen === 'game' && (
        <QuizDock
          theme={theme}
          current={current}
          question={question}
          asked={asked}
          feedback={feedback}
          picked={picked}
          locked={locked}
          isSpeedMode={gameMode === 'speed'}
          timeLeft={timeLeft}
          timeLimit={SPEED_LIMIT_SEC}
          collapsed={dockCollapsed}
          cameraPreset={cameraPreset}
          onToggleCollapse={() => setDockCollapsed((v) => !v)}
          onChangeCamera={(preset) => {
            sound.click();
            setCameraPreset(preset);
          }}
          onAnswer={(opt) => submitAnswer(opt, false)}
        />
      )}

      {/* Victory Dialog */}
      {screen === 'over' && winner && (
        <VictoryModal
          theme={theme}
          winner={winner}
          ranked={ranked}
          asked={asked}
          elapsedText={elapsedText}
          mistakes={mistakes}
          onRestart={startGame}
          onBackToSetup={backToSetup}
        />
      )}

      {/* History Drawer */}
      {showHistory && (
        <HistoryDrawer
          theme={theme}
          stats={stats}
          history={history}
          onClose={() => setShowHistory(false)}
          onClear={() => {
            sound.click();
            clearHistory();
            resetAllStats();
            setHistory([]);
            setStats(loadStats());
          }}
        />
      )}
    </div>
  );
}
