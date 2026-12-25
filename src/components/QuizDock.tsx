import React from 'react';
import {
  Bot,
  ChevronDown,
  ChevronUp,
  Clock,
  Dices,
  Flame,
  Shield,
  Star,
} from 'lucide-react';
import {
  BoardTheme,
  CameraPreset,
  GameFeedback,
  PlayerState,
  Question,
} from '../game/types';

export interface QuizDockProps {
  theme: BoardTheme;
  current: PlayerState;
  question: Question;
  asked: number;
  feedback: GameFeedback | null;
  picked: number | null;
  locked: boolean;
  isSpeedMode: boolean;
  timeLeft: number;
  timeLimit: number;
  collapsed: boolean;
  cameraPreset: CameraPreset;
  onToggleCollapse: () => void;
  onChangeCamera: (preset: CameraPreset) => void;
  onAnswer: (opt: number) => void;
}

const CAMERA_OPTIONS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'overview', label: '总览' },
  { id: 'follow', label: '跟随' },
  { id: 'top', label: '俯视' },
];

export const QuizDock: React.FC<QuizDockProps> = ({
  theme,
  current,
  question,
  asked,
  feedback,
  picked,
  locked,
  isSpeedMode,
  timeLeft,
  timeLimit,
  collapsed,
  cameraPreset,
  onToggleCollapse,
  onChangeCamera,
  onAnswer,
}) => {
  const dark = theme === 'sunset';
  const surfaceCls = dark
    ? 'bg-[#1a1f36]/95 border-white/12 text-slate-100 shadow-2xl'
    : 'bg-[#fffdf9]/95 border-slate-900/10 text-slate-800 shadow-[0_20px_50px_-20px_rgba(30,41,59,0.28)]';
  const mutedText = dark ? 'text-slate-400' : 'text-slate-500';
  const segBg = dark ? 'bg-slate-800/90' : 'bg-slate-100';
  const segActive = dark ? 'bg-amber-500 text-slate-950 font-bold' : 'bg-white text-slate-900 font-bold shadow-sm';
  const segIdle = dark ? 'text-slate-300 hover:text-white' : 'text-slate-600 hover:text-slate-900';

  const ratio = isSpeedMode && timeLimit > 0 ? Math.max(0, Math.min(1, timeLeft / timeLimit)) : 1;
  const urgent = isSpeedMode && timeLeft <= 3.5 && !feedback;

  const optCls = (opt: number) => {
    const base =
      'relative flex min-h-[54px] sm:min-h-[60px] items-center justify-center rounded-xl border-2 px-3 py-2 text-2xl sm:text-3xl font-extrabold tabular-nums transition-all cursor-pointer select-none';
    if (feedback) {
      if (opt === question.ans) {
        return `${base} border-emerald-500 bg-emerald-50 text-emerald-700 animate-answer-bounce`;
      }
      if (opt === picked) {
        return `${base} border-rose-500 bg-rose-50 text-rose-700 animate-answer-shake`;
      }
      return `${base} opacity-40 ${
        dark ? 'border-white/10 bg-slate-800/60 text-slate-400' : 'border-slate-200 bg-slate-50 text-slate-400'
      }`;
    }
    return `${base} ${
      dark
        ? 'border-white/15 bg-slate-800/90 text-slate-100 hover:border-amber-400 hover:bg-slate-800 active:scale-[0.97]'
        : 'border-slate-200 bg-white text-slate-900 hover:border-amber-500 hover:bg-amber-50/50 active:scale-[0.97] shadow-sm'
    }`;
  };

  const feedbackTextColor =
    feedback?.type === 'ok' || feedback?.type === 'boost'
      ? dark
        ? 'text-emerald-300'
        : 'text-emerald-700'
      : feedback?.type === 'shield'
        ? dark
          ? 'text-sky-300'
          : 'text-sky-700'
        : dark
          ? 'text-rose-300'
          : 'text-rose-700';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-20 flex flex-col items-center px-3 sm:bottom-4">
      {/* Collapse toggle handle attached to top edge */}
      <button
        type="button"
        onClick={onToggleCollapse}
        className={`pointer-events-auto mb-1 inline-flex items-center gap-1.5 rounded-t-xl border border-b-0 px-3.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          dark
            ? 'border-white/12 bg-[#1a1f36]/95 text-slate-200 hover:text-white'
            : 'border-slate-900/10 bg-[#fffdf9]/95 text-slate-600 hover:text-slate-900'
        }`}
      >
        {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        <span>{collapsed ? '展开答题面板' : '收起面板 (H)'}</span>
      </button>

      {!collapsed && (
        <section
          className={`pointer-events-auto relative w-full max-w-[920px] overflow-hidden rounded-2xl border p-3.5 sm:p-4 ${surfaceCls}`}
          aria-label="答题面板"
        >
          {/* Speed Rush thin progress line at very top of card */}
          {isSpeedMode && (
            <div className="absolute inset-x-0 top-0 h-1 bg-slate-500/15">
              <div
                className={`h-full transition-[width] duration-150 ${
                  urgent ? 'bg-rose-500' : 'bg-amber-500'
                }`}
                style={{ width: `${ratio * 100}%` }}
              />
            </div>
          )}

          {/* Top info row: turn identity + clean unboxed stats + camera presets */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2 text-xs sm:text-sm">
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 bg-white text-base leading-none"
                style={{ borderColor: current.color }}
              >
                {current.emoji}
              </span>
              <span className="truncate font-bold">{current.name}</span>
              {current.isAI && (
                <span className={`inline-flex items-center gap-1 text-xs ${mutedText}`}>
                  <Bot className="h-3.5 w-3.5" />
                  思考中
                </span>
              )}
              <span className={mutedText} aria-hidden="true">·</span>
              <span className={`tabular-nums ${mutedText}`}>第 {asked + 1} 题</span>

              {current.streak >= 2 && (
                <>
                  <span className={mutedText} aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                    <Flame className="h-3.5 w-3.5" />
                    <span className="tabular-nums">{current.streak} 连击</span>
                  </span>
                </>
              )}

              {current.hasShield && (
                <>
                  <span className={mutedText} aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-sky-600">
                    <Shield className="h-3.5 w-3.5" />
                    护盾
                  </span>
                </>
              )}

              {current.stars > 0 && (
                <>
                  <span className={mutedText} aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-500">
                    <Star className="h-3.5 w-3.5 fill-current" />
                    <span className="tabular-nums">{current.stars}</span>
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              {isSpeedMode && !feedback && (
                <span
                  className={`inline-flex items-center gap-1 text-xs font-bold tabular-nums ${
                    urgent ? 'text-rose-600' : mutedText
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  {Math.ceil(timeLeft)}s
                </span>
              )}

              <div className={`flex items-center gap-0.5 rounded-lg p-0.5 ${segBg}`}>
                {CAMERA_OPTIONS.map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => onChangeCamera(cam.id)}
                    className={`rounded-md px-2 py-1 text-[11px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      cameraPreset === cam.id ? segActive : segIdle
                    }`}
                  >
                    {cam.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Expression + Answer grid */}
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:gap-5">
            <div className="flex shrink-0 items-center justify-center gap-2.5 py-1 tabular-nums md:min-w-[260px]">
              <span className="text-4xl font-black tracking-tight sm:text-[46px]">{question.a}</span>
              <span className={`text-2xl font-bold sm:text-3xl ${mutedText}`}>{question.op}</span>
              <span className="text-4xl font-black tracking-tight sm:text-[46px]">{question.b}</span>
              <span className={`text-2xl font-bold sm:text-3xl ${mutedText}`}>=</span>
              <span
                className={`flex h-12 min-w-[54px] items-center justify-center rounded-xl border-2 border-dashed px-2 text-3xl font-black sm:h-14 sm:min-w-[62px] sm:text-4xl ${
                  feedback
                    ? feedback.type === 'ok' || feedback.type === 'boost'
                      ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600'
                      : 'border-rose-500 bg-rose-500/10 text-rose-600'
                    : dark
                      ? 'border-amber-400/60 bg-amber-400/10 text-amber-300'
                      : 'border-amber-500/60 bg-amber-500/10 text-amber-700'
                }`}
              >
                {feedback ? question.ans : '?'}
              </span>
            </div>

            <div
              className={`grid flex-1 gap-2 sm:gap-2.5 ${
                question.options.length === 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'
              }`}
            >
              {question.options.map((opt, idx) => (
                <button
                  key={`${asked}-${idx}-${opt}`}
                  type="button"
                  disabled={locked || !!feedback || current.isAI}
                  onClick={() => onAnswer(opt)}
                  className={optCls(opt)}
                >
                  <span
                    className={`absolute left-2 top-1.5 hidden text-[10px] font-semibold sm:inline ${
                      dark ? 'text-slate-400' : 'text-slate-400'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span>{opt}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Feedback / status line */}
          <div className="mt-2.5 flex min-h-[22px] items-center justify-center gap-2 text-center text-xs font-semibold sm:text-sm">
            {feedback ? (
              <div className={`animate-feedback-pop flex flex-wrap items-center justify-center gap-2 ${feedbackTextColor}`}>
                {feedback.diceRoll !== undefined && (
                  <span className="inline-flex items-center gap-1 font-bold">
                    <Dices className="h-4 w-4" />
                    骰出 {feedback.diceRoll} 步
                  </span>
                )}
                <span>{feedback.text}</span>
                {feedback.subText && (
                  <span className={dark ? 'text-slate-300' : 'text-slate-600'}>
                    · {feedback.subText}
                  </span>
                )}
              </div>
            ) : (
              <span className={mutedText}>
                {current.isAI
                  ? `${current.name} 正在思考题目…`
                  : '快捷键 1–4 作答 · 拖动画面可 360° 欣赏棋盘'}
              </span>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
