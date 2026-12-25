import { DifficultyLevel, OpMode, Question, SpecialTileType } from './types';

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle<T>(list: T[]): T[] {
  const arr = list.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function makeOptions(ans: number, level: DifficultyLevel, op: '+' | '-' | '×'): number[] {
  const count = op === '×' ? 4 : level <= 10 ? 3 : 4;
  const maxVal = op === '×' ? (level <= 10 ? 45 : level <= 20 ? 81 : 100) : level;
  const set = new Set<number>([ans]);

  const deltas =
    op === '×'
      ? [1, -1, 2, -2, 3, -3, 5, -5, 6, -6, 8, -8, 9, -9, 10, -10]
      : [1, -1, 2, -2, 10, -10, 9, -9, 11, -11, 3, -3];

  const cands = shuffle(deltas.map((d) => ans + d));
  for (const c of cands) {
    if (set.size >= count) break;
    if (c >= 0 && c <= maxVal) {
      set.add(c);
    }
  }

  let guard = 0;
  while (set.size < count && guard++ < 300) {
    const r = randInt(0, maxVal);
    set.add(r);
  }
  return shuffle(Array.from(set));
}

export function makeQuestion(
  level: DifficultyLevel,
  opMode: OpMode,
  recent: string[],
): Question {
  const effectiveOp = (): '+' | '-' | '×' => {
    if (opMode === 'add') return '+';
    if (opMode === 'sub') return '-';
    if (opMode === 'mul') return '×';
    return Math.random() < 0.5 ? '+' : '-';
  };

  for (let t = 0; t < 160; t++) {
    const op = effectiveOp();
    let a = 1;
    let b = 1;
    let ans = 2;

    if (op === '×') {
      if (level <= 10) {
        a = randInt(2, 5);
        b = randInt(2, 6);
      } else if (level <= 20) {
        a = randInt(2, 9);
        b = randInt(2, 9);
      } else {
        a = randInt(3, 12);
        b = randInt(2, 9);
        if (a * b > 100) continue;
      }
      ans = a * b;
    } else if (level <= 10) {
      if (op === '+') {
        a = randInt(1, 9);
        b = randInt(1, 10 - a);
      } else {
        a = randInt(2, 10);
        b = randInt(1, a);
      }
      ans = op === '+' ? a + b : a - b;
    } else if (level <= 20) {
      if (op === '+') {
        if (Math.random() < 0.5) {
          a = randInt(2, 9);
          b = randInt(Math.max(2, 11 - a), 9);
        } else {
          a = randInt(2, 10);
          b = randInt(2, 20 - a);
        }
      } else {
        if (Math.random() < 0.5) {
          a = randInt(11, 18);
          b = randInt(Math.max(2, a - 9), 9);
        } else {
          a = randInt(10, 20);
          b = randInt(2, a - 1);
        }
      }
      ans = op === '+' ? a + b : a - b;
    } else {
      if (op === '+') {
        a = randInt(5, 95);
        b = randInt(2, 100 - a);
      } else {
        a = randInt(12, 100);
        b = randInt(2, a - 1);
      }
      ans = op === '+' ? a + b : a - b;
    }

    if (ans < 0 || (op !== '×' && ans > level)) continue;
    const key = `${a}${op}${b}`;
    if (recent.includes(key)) continue;
    return {
      a,
      b,
      op,
      ans,
      key,
      options: makeOptions(ans, level, op),
    };
  }

  // Fallback
  if (opMode === 'mul') {
    const a = randInt(2, 5);
    const b = randInt(2, 5);
    const ans = a * b;
    return { a, b, op: '×', ans, key: `${a}×${b}`, options: makeOptions(ans, level, '×') };
  }
  const fa = randInt(1, Math.min(5, level - 1));
  const fb = randInt(1, Math.min(5, level - fa));
  const ans = fa + fb;
  return { a: fa, b: fb, op: '+', ans, key: `${fa}+${fb}`, options: makeOptions(ans, level, '+') };
}

export function generateSpecialTiles(): Record<number, SpecialTileType> {
  // Deterministic fairness across all lanes:
  // Pick 3 distinct tiles between 2 and 8
  const candidates = shuffle([2, 3, 4, 5, 6, 7, 8]);
  const map: Record<number, SpecialTileType> = {};
  map[candidates[0]] = 'boost';
  map[candidates[1]] = 'shield';
  map[candidates[2]] = 'star';
  return map;
}

export function rollDiceSteps(): number {
  return randInt(1, 3);
}

export function pickAIAnswer(question: Question, level: DifficultyLevel): number {
  const accuracy = level <= 10 ? 0.85 : level <= 20 ? 0.78 : 0.72;
  if (Math.random() < accuracy) {
    return question.ans;
  }
  const wrongOptions = question.options.filter((o) => o !== question.ans);
  if (wrongOptions.length === 0) return question.ans;
  return wrongOptions[Math.floor(Math.random() * wrongOptions.length)];
}
