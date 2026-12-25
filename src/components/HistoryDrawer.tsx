import React from 'react';
import { Trash2, X } from 'lucide-react';
import {
  BoardTheme,
  LifetimeStats,
  MatchRecord,
} from '../game/types';

export interface HistoryDrawerProps {
  theme: BoardTheme;
  stats: LifetimeStats;
  history: MatchRecord[];
  onClose: () => void;
  onClear: () => void;
}

const OP_LABEL: Record<MatchRecord['opMode'], string> = {
  mixed: '加减混合',
  add: '纯加法',
  sub: '纯减法',
  mul: '九九乘法',
};

const MODE_LABEL: Record<MatchRecord['gameMode'], string> = {
  classic: '经典',
  dice: '骰子',
  speed: '极速',
};

function formatDate(ts: number): string {
  try {
    const d = new Date(ts);
    const m = d.getMonth() + 1;
    const day = d.getDate();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${m}/${day} ${hh}:${mm}`;
  } catch {
    return '';
  }
}

export const HistoryDrawer: React.FC<HistoryDrawerProps> = ({
  theme,
  stats,
  history,
  onClose,
  onClear,
}) => {
  const dark = theme === 'sunset';
  const cardCls = dark
    ? 'bg-[#1a1f36] border-white/12 text-slate-100'
    : 'bg-[#fffdf9] border-slate-900/10 text-slate-800';
  const mutedCls = dark ? 'text-slate-400' : 'text-slate-500';
  const borderCls = dark ? 'border-white/10' : 'border-slate-200';
  const overallAcc =
    stats.totalQuestions > 0
      ? `${Math.round((stats.totalRight / stats.totalQuestions) * 100)}%`
      : '—';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="历史战绩"
        onClick={(e) => e.stopPropagation()}
        className={`animate-modal-rise thin-scroll max-h-[85vh] w-full max-w-[540px] overflow-y-auto rounded-2xl border p-5 shadow-2xl ${cardCls}`}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold tracking-tight">历史战绩</h2>
          <div className="flex items-center gap-2">
            {history.length > 0 && (
              <button
                type="button"
                onClick={onClear}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  dark
                    ? 'border-white/12 text-slate-300 hover:bg-slate-800 hover:text-rose-300'
                    : 'border-slate-200 text-slate-600 hover:bg-rose-50 hover:text-rose-600'
                }`}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>清空</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭"
              className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                dark
                  ? 'border-white/12 text-slate-300 hover:bg-slate-800'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Lifetime metrics row (no heavy card-within-card nesting) */}
        <div className={`mt-4 grid grid-cols-4 gap-2 border-y py-3 text-center tabular-nums ${borderCls}`}>
          <div>
            <div className="text-xl font-black">{stats.matchesPlayed}</div>
            <div className={`text-[11px] ${mutedCls}`}>对局数</div>
          </div>
          <div>
            <div className="text-xl font-black">{stats.totalQuestions}</div>
            <div className={`text-[11px] ${mutedCls}`}>累计题数</div>
          </div>
          <div>
            <div className="text-xl font-black">{overallAcc}</div>
            <div className={`text-[11px] ${mutedCls}`}>总正确率</div>
          </div>
          <div>
            <div className="text-xl font-black">{stats.bestStreak}</div>
            <div className={`text-[11px] ${mutedCls}`}>最高连击</div>
          </div>
        </div>

        {history.length === 0 ? (
          <p className={`py-8 text-center text-sm ${mutedCls}`}>
            还没有完成的对局记录，开始第一局吧。
          </p>
        ) : (
          <div className="mt-2 divide-y divide-slate-500/15">
            {history.map((rec) => (
              <div key={rec.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div className="min-w-0">
                  <div className="font-bold">
                    {rec.winnerEmoji} {rec.winnerName} 获胜
                  </div>
                  <div className={`mt-0.5 text-xs tabular-nums ${mutedCls}`}>
                    {rec.level} 以内 · {OP_LABEL[rec.opMode]} · {MODE_LABEL[rec.gameMode]} · {rec.asked} 题 · {rec.elapsedSec}s
                  </div>
                </div>
                <div className={`text-xs tabular-nums ${mutedCls}`}>
                  {formatDate(rec.finishedAt)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
