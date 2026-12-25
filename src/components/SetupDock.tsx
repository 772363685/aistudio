import React, { useState } from 'react';
import { Bot, ChevronDown, ChevronUp, Play, User } from 'lucide-react';
import {
  BoardTheme,
  DifficultyLevel,
  GAME_MODE_OPTIONS,
  GameMode,
  LEVEL_OPTIONS,
  OP_OPTIONS,
  OpMode,
  PlayerState,
} from '../game/types';

export interface SetupDockProps {
  theme: BoardTheme;
  playerCount: 2 | 3;
  level: DifficultyLevel;
  opMode: OpMode;
  gameMode: GameMode;
  players: PlayerState[];
  onSetCount: (count: 2 | 3) => void;
  onSetLevel: (level: DifficultyLevel) => void;
  onSetOpMode: (op: OpMode) => void;
  onSetGameMode: (mode: GameMode) => void;
  onCycleEmoji: (idx: number) => void;
  onUpdateName: (idx: number, name: string) => void;
  onToggleAI: (idx: number) => void;
  onStart: () => void;
}

export const SetupDock: React.FC<SetupDockProps> = ({
  theme,
  playerCount,
  level,
  opMode,
  gameMode,
  players,
  onSetCount,
  onSetLevel,
  onSetOpMode,
  onSetGameMode,
  onCycleEmoji,
  onUpdateName,
  onToggleAI,
  onStart,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const dark = theme === 'sunset';

  const surfaceCls = dark
    ? 'bg-[#1a1f36]/95 border-white/12 text-slate-100 shadow-2xl'
    : 'bg-[#fffdf9]/95 border-slate-900/10 text-slate-800 shadow-[0_20px_50px_-20px_rgba(30,41,59,0.28)]';
  const segBg = dark ? 'bg-slate-800/90' : 'bg-slate-100';
  const segActive = dark
    ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
    : 'bg-white text-slate-900 font-bold shadow-sm';
  const segIdle = dark
    ? 'text-slate-300 hover:text-white'
    : 'text-slate-600 hover:text-slate-900';
  const mutedText = dark ? 'text-slate-400' : 'text-slate-500';
  const inputCls = dark
    ? 'bg-slate-800/90 border-white/12 text-slate-100 focus:border-amber-400'
    : 'bg-white border-slate-200 text-slate-800 focus:border-amber-500';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex flex-col items-center px-3 sm:bottom-5">
      {/* Collapse handle */}
      <button
        type="button"
        onClick={() => setCollapsed((v) => !v)}
        className={`pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded-t-xl border border-b-0 px-3.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          dark
            ? 'border-white/12 bg-[#1a1f36]/95 text-slate-200 hover:text-white'
            : 'border-slate-900/10 bg-[#fffdf9]/95 text-slate-600 hover:text-slate-900'
        }`}
      >
        {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        <span>{collapsed ? '展开设置' : '收起看棋盘'}</span>
      </button>

      {!collapsed && (
        <section
          className={`pointer-events-auto w-full max-w-[960px] rounded-2xl border p-3.5 sm:p-4 ${surfaceCls}`}
          aria-label="游戏设置"
        >
          {/* Compact row of segmented game options */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
            {/* Player count */}
            <div className="md:col-span-2">
              <div className={`mb-1 text-[11px] font-semibold tracking-wide ${mutedText}`}>
                对战人数
              </div>
              <div className={`grid grid-cols-2 gap-1 rounded-lg p-1 ${segBg}`}>
                {([2, 3] as const).map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => onSetCount(cnt)}
                    className={`rounded-md px-2 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      playerCount === cnt ? segActive : segIdle
                    }`}
                  >
                    {cnt} 人
                  </button>
                ))}
              </div>
            </div>

            {/* Difficulty */}
            <div className="md:col-span-3">
              <div className={`mb-1 text-[11px] font-semibold tracking-wide ${mutedText}`}>
                数值范围
              </div>
              <div className={`grid grid-cols-3 gap-1 rounded-lg p-1 ${segBg}`}>
                {LEVEL_OPTIONS.map((lv) => (
                  <button
                    key={lv.value}
                    type="button"
                    onClick={() => onSetLevel(lv.value)}
                    className={`rounded-md px-2 py-1.5 text-xs tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      level === lv.value ? segActive : segIdle
                    }`}
                  >
                    {lv.value} 以内
                  </button>
                ))}
              </div>
            </div>

            {/* Operation mode */}
            <div className="md:col-span-4">
              <div className={`mb-1 text-[11px] font-semibold tracking-wide ${mutedText}`}>
                题型选择
              </div>
              <div className={`grid grid-cols-4 gap-1 rounded-lg p-1 ${segBg}`}>
                {OP_OPTIONS.map((op) => (
                  <button
                    key={op.value}
                    type="button"
                    onClick={() => onSetOpMode(op.value)}
                    className={`rounded-md px-1.5 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      opMode === op.value ? segActive : segIdle
                    }`}
                  >
                    {op.label === '加减混合' ? '加减' : op.label === '九九乘法' ? '乘法' : op.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Game mode */}
            <div className="md:col-span-3">
              <div className={`mb-1 text-[11px] font-semibold tracking-wide ${mutedText}`}>
                玩法模式
              </div>
              <div className={`grid grid-cols-3 gap-1 rounded-lg p-1 ${segBg}`}>
                {GAME_MODE_OPTIONS.map((gm) => (
                  <button
                    key={gm.value}
                    type="button"
                    onClick={() => onSetGameMode(gm.value)}
                    title={gm.desc}
                    className={`rounded-md px-1.5 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      gameMode === gm.value ? segActive : segIdle
                    }`}
                  >
                    {gm.label.replace('模式', '').replace('飞翔', '').replace('挑战', '')}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Player slots + Start CTA */}
          <div className="mt-3 flex flex-col gap-2.5 border-t pt-3 sm:flex-row sm:items-center sm:justify-between border-slate-500/15">
            <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {players.map((p, idx) => (
                <div
                  key={p.id}
                  className={`flex items-center gap-2 rounded-xl border px-2 py-1.5 ${
                    dark ? 'border-white/10 bg-slate-800/60' : 'border-slate-200/80 bg-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onCycleEmoji(idx)}
                    title="点击切换头像"
                    aria-label={`给玩家 ${idx + 1} 切换头像`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 bg-white text-lg leading-none transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                    style={{ borderColor: p.color }}
                  >
                    {p.emoji}
                  </button>
                  <input
                    type="text"
                    maxLength={6}
                    value={p.name}
                    onChange={(e) => onUpdateName(idx, e.target.value)}
                    placeholder={`玩家 ${idx + 1}`}
                    aria-label={`第 ${idx + 1} 位玩家名称`}
                    className={`min-w-0 flex-1 rounded-md border px-2 py-1 text-xs font-semibold outline-none ${inputCls}`}
                  />
                  {idx > 0 && (
                    <button
                      type="button"
                      onClick={() => onToggleAI(idx)}
                      title={p.isAI ? '当前为电脑对手，点击切换为玩家' : '当前为玩家，点击切换为电脑对手'}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        p.isAI
                          ? dark
                            ? 'bg-sky-500/20 text-sky-300'
                            : 'bg-sky-100 text-sky-700'
                          : dark
                            ? 'bg-slate-700/70 text-slate-300'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {p.isAI ? <Bot className="h-3 w-3" /> : <User className="h-3 w-3" />}
                      <span>{p.isAI ? '电脑' : '玩家'}</span>
                    </button>
                  )}
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={onStart}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 text-sm font-bold text-slate-950 shadow-md transition-all hover:bg-amber-400 active:scale-[0.98] whitespace-nowrap cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>开始游戏</span>
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
