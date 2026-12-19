// エイムかんたん診断の点数の計算（画面とは別。tests\shindan.test.mjs で確かめる）
import { QUESTIONS, TYPES } from './data.js';

// answers：質問ごとに選んだ番号（0〜3）の配列。答えていない所は null
export function scores(answers) {
  const s = Object.fromEntries(TYPES.map((t) => [t, 0]));
  QUESTIONS.forEach((q, i) => {
    const a = answers[i];
    if (a == null || !q.c[a]) return;
    for (const [t, n] of Object.entries(q.c[a][1])) s[t] += n;
  });
  return s;
}

// いちばん点が高いタイプ。同点のときは D（見てみないと分からない）
export function resultType(answers) {
  const s = scores(answers);
  const top = Math.max(...TYPES.map((t) => s[t]));
  const best = TYPES.filter((t) => s[t] === top);
  return best.length === 1 ? best[0] : 'D';
}

// タイプごとの満点（10問それぞれで、そのタイプにいちばん多く入る答えの点の合計）
export function maxScores() {
  const m = Object.fromEntries(TYPES.map((t) => [t, 0]));
  for (const q of QUESTIONS) for (const t of TYPES) m[t] += Math.max(0, ...q.c.map((c) => c[1][t] || 0));
  return m;
}
