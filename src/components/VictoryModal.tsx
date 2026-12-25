import React, { useState } from 'react';
import { Award, RotateCcw, Settings, Star, Trophy } from 'lucide-react';
import { BoardTheme, MistakeRecord, PlayerState } from '../game/types';

export interface VictoryModalProps {
  theme: BoardTheme;
  winner: PlayerState;
  ranked: PlayerState[];
  asked: number;
  elapsedText: string;
  mistakes: MistakeRecord[];
  onRestart: () => void;
  onBackToSetup: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  theme,
  winner,
  ranked,
  asked,
  elapsedText,
  mistakes,
  onRestart,
  onBackToSetup,
}) => {
  const [tab, setTab] = useState<'rank' | 'mistakes'>('rank');
  const dark = theme === 'sunset';

  const cardCls = dark
    ? 'bg-[#1a1f36] border-white/12 text-slate-100'
    : 'bg-[#fffdf9] border-slate-900/10 text-slate-800';
  const mutedCls = dark ? 'text-slate-400' : 'text-slate-500';
  const tableBorder = dark ? 'border-white/10' : 'border-slate-200';
  const headBg = dark ? 'bg-slate-800/80 text-slate-300' : 'bg-slate-100/90 text-slate-600';

  const accuracy = (p: PlayerState) => {
    const total = p.right + p.wrong;
    if (!total) return '—';
    return `${Math.round((p.right / total) * 100)}%`;
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/50 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-label="本局结果"
        className={`animate-modal-rise thin-scroll max-h-[88vh] w-full max-w-[540px] overflow-y-auto rounded-2xl border p-5 sm:p-6 shadow-2xl ${cardCls}`}
      >
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-500">
            <Trophy className="h-8 w-8" />
          </div>
          <h2 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">
            {winner.emoji} {winner.name} 获胜
          </h2>
          <p className={`mt-1 text-xs sm:text-sm tabular-nums ${mutedCls}`}>
            本局共 {asked} 题 · 用时 {elapsedText} · 错题 {mistakes.length} 道
          </p>
        </div>

        {/* Clean segmented tabs */}
        <div
          className={`mt-4 grid grid-cols-2 gap-1 rounded-lg p-1 ${
            dark ? 'bg-slate-800/80' : 'bg-slate-100'
          }`}
        >
          <button
            type="button"
            onClick={() => setTab('rank')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'rank'
                ? dark
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-white text-slate-900 shadow-sm'
                : dark
                  ? 'text-slate-300 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Award className="h-3.5 w-3.5" />
            <span>本局排行</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('mistakes')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'mistakes'
                ? dark
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-white text-slate-900 shadow-sm'
                : dark
                  ? 'text-slate-300 hover:text-white'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>错题回顾 ({mistakes.length})</span>
          </button>
        </div>

        {tab === 'rank' ? (
          <div className={`mt-3 overflow-hidden rounded-xl border ${tableBorder}`}>
            <div className={`grid grid-cols-[1.6fr_0.7fr_0.7fr_0.85fr_0.65fr] items-center gap-1 px-3 py-2 text-[11px] font-bold ${headBg}`}>
              <span>玩家</span>
              <span className="text-center">答对</span>
              <span className="text-center">答错</span>
              <span className="text-center">正确率</span>
              <span className="text-right">格数</span>
            </div>
            {ranked.map((p, idx) => (
              <div
                key={p.id}
                className={`grid grid-cols-[1.6fr_0.7fr_0.7fr_0.85fr_0.65fr] items-center gap-1 border-t px-3 py-2.5 text-sm tabular-nums ${tableBorder}`}
              >
                <div className="flex min-w-0 items-center gap-2 font-bold">
                  <span className={`w-4 text-xs ${idx === 0 ? 'text-amber-500' : mutedCls}`}>
                    {idx + 1}
                  </span>
                  <span className="truncate">
                    {p.emoji} {p.name}
                  </span>
                  {p.stars > 0 && (
                    <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-amber-500">
                      <Star className="h-3 w-3 fill-current" />
                      {p.stars}
                    </span>
                  )}
                </div>
                <span className="text-center font-semibold text-emerald-600">{p.right}</span>
                <span className="text-center font-semibold text-rose-500">{p.wrong}</span>
                <span className="text-center font-semibold">{accuracy(p)}</span>
                <span className="text-right font-extrabold">{p.pos}/10</span>
              </div>
            ))}
          </div>
        ) : (
          <div className={`mt-3 rounded-xl border p-3 ${tableBorder}`}>
            {mistakes.length === 0 ? (
              <p className={`py-6 text-center text-sm font-medium ${mutedCls}`}>
                本局全部答对，没有错题，表现太棒了。
              </p>
            ) : (
              <div className="divide-y divide-slate-500/15">
                {mistakes.map((m, idx) => (
                  <div
                    key={`${m.expr}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm tabular-nums"
                  >
                    <div className="flex items-center gap-2">
                      <span>{m.playerEmoji}</span>
                      <span className={`text-xs ${mutedCls}`}>{m.playerName}</span>
                      <span className="font-bold">{m.expr} = ?</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <span className="text-rose-500">
                        {m.timeout ? '超时' : `误选 ${m.picked}`}
                      </span>
                      <span className={mutedCls}>/</span>
                      <span className="text-emerald-600">正解 {m.correct}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 text-sm font-bold text-slate-950 shadow-sm transition-colors hover:bg-amber-400 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>再来一局</span>
          </button>
          <button
            type="button"
            onClick={onBackToSetup}
            className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl border px-5 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              dark
                ? 'border-white/15 bg-slate-800/80 text-slate-200 hover:bg-slate-700'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Settings className="h-4 w-4" />
            <span>调整设置</span>
          </button>
        </div>
      </section>
    </div>
  );
};
