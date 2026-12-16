// 答えの検査と、Google フォームに送る中身づくり（画面の動きとは分けてある。tests/ で確かめる）
import { QUESTIONS } from './questions.js';

export const REQUIRED_MSG = 'この質問は回答必須です';
export const XID_MSG = 'X の ID の形がちがうようです。@ のあとの英数字を書いてください（例：@Coaching_yutaro）';
export const PAY_OTHER_MSG = '「その他」の支払い方法を書いてください（例：Amazon ギフト券）';

const XID_TITLE = 'X の ID';

function isEmpty(v) {
  return v == null || String(v).trim() === '';
}

// 「@abc」「abc」「https://x.com/abc」などを、DM できる形「@abc」にそろえる
export function normalizeXId(s) {
  let t = String(s ?? '').normalize('NFKC').trim();
  if (!t) return '';
  const m = t.match(/(?:^|\/\/|\.)(?:x|twitter)\.com\/([^/?#\s]+)/i);
  if (m) t = m[1];
  t = t.replace(/^@+/, '').trim();
  return t ? '@' + t : '';
}

function isXId(s) {
  return /^@[A-Za-z0-9_]{1,15}$/.test(s);
}

// まちがいのある質問だけ { entry: 文 } で返す
export function validate(answers) {
  const errs = {};
  for (const q of QUESTIONS) {
    const v = answers[q.entry];
    if ((q.required || q.must) && isEmpty(v)) errs[q.entry] = REQUIRED_MSG;
    else if (q.title === XID_TITLE && !isEmpty(v) && !isXId(normalizeXId(v))) errs[q.entry] = XID_MSG;
    else if (q.pay && /^その他：?\s*$/.test(String(v ?? '').trim())) errs[q.entry] = PAY_OTHER_MSG;
  }
  return errs;
}

// answers から Google フォームの formResponse に送る中身を作る
export function buildPayload(answers) {
  const p = new URLSearchParams();
  for (const q of QUESTIONS) {
    const v = answers[q.entry];
    if (isEmpty(v)) continue;
    p.append(`entry.${q.entry}`, q.title === XID_TITLE ? normalizeXId(v) : String(v).trim());
  }
  p.append('fvv', '1');
  p.append('pageHistory', '0');
  return p;
}
