// エイムかんたん診断の動き：最初の画面 → 11問（押すと次へ）→ 結果（画像を保存・X にポスト・もう一度）
// 2つの場所で使う（2026-12-19）
//   診断ページ（shindan\index.html）… <main id="app"> に出す
//   募集ページの最初の画面（index.html）… <div id="shindan-root"> に出す（本人「最初の画面に入れる」）。ページは移らない
// 部品の名前はすべて sd- から始める（募集ページの .btn などとぶつからないように）。見た目は sd.css
import { QUESTIONS, RESULTS, COMMON } from './data.js';
import { resultType } from './logic.js';

const root = document.getElementById('shindan-root') || document.getElementById('app');
const EMBED = root.id === 'shindan-root';
const STORE = EMBED ? 'kando-shindan-home-v1' : 'kando-shindan-v1';
const N = QUESTIONS.length;
let state = load();
let busy = false;
let imgFile = null; // 結果の画像（結果の画面を出したときに先に作っておく。iPhone は押した直後でないと保存の画面が出ないため）

function fresh() { return { step: 'start', i: 0, answers: Array(N).fill(null) }; }
function load() {
  try {
    const s = JSON.parse(sessionStorage.getItem(STORE));
    if (s && Array.isArray(s.answers) && s.answers.length === N && ['start', 'q', 'result'].includes(s.step)) return s;
  } catch (e) { /* 読めなければ最初から */ }
  return fresh();
}
function save() { try { sessionStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* 保存できなくても続ける */ } }

// 小さな DOM づくり（文字は textContent で入れる）
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null) el.append(kid);
  return el;
}
// 見出しの大きさ：診断ページでは h1、募集ページの中では h2（ページの h1 は別にあるため）
const H1 = EMBED ? 'h2' : 'h1';
const H2 = EMBED ? 'h3' : 'h2';

function go(step, i = state.i) {
  state.step = step;
  state.i = i;
  save();
  render(true);
}

function render(moved) {
  busy = false;
  const view = state.step === 'q' ? question() : state.step === 'result' ? result() : start();
  root.replaceChildren(view);
  if (!moved) return;
  // 診断ページは一番上へ。募集ページの中では、診断の枠の頭へ（上のバーの下に来るように sd.css の scroll-margin-top で合わせる）
  // なめらかなスクロール（募集ページの scroll-behavior:smooth）は途中で止まることがあるので、一瞬で動かす
  const html = document.documentElement;
  const keepBehavior = html.style.scrollBehavior;
  html.style.scrollBehavior = 'auto';
  if (EMBED) root.scrollIntoView({ block: 'start' });
  else window.scrollTo(0, 0);
  html.style.scrollBehavior = keepBehavior;
  const t = view.querySelector('[data-focus]');
  if (t) t.focus({ preventScroll: true });
}

// ---------- 最初の画面 ----------
function start() {
  const title = h(H1, { class: 'sd-title', 'data-focus': true, tabindex: '-1' }, 'あなたの今の', h('br'), h('b', { text: 'AIMの状態' }), 'が', h('br'), 'わかります');
  const go1 = () => { state = fresh(); go('q', 0); };
  if (EMBED) {
    return h('section', { class: 'sd-st' },
      h('p', { class: 'sd-eb', text: 'AIMかんたん診断' }),
      title,
      h('p', { class: 'sd-inline', text: `${N}の質問に答えるだけ・約2分・無料・登録なし` }),
      h('button', { class: 'sd-btn', type: 'button', onclick: go1 }, '診断をはじめる'),
      h('p', { class: 'sd-note', text: 'かんたん診断（目安）です。PAD の人向け。' }));
  }
  return h('section', { class: 'sd-st' },
    h('p', { class: 'sd-eb', text: 'AIMかんたん診断' }),
    title,
    h('ul', { class: 'sd-facts' },
      h('li', { text: `${N}の質問に答えるだけ` }),
      h('li', { text: '約2分・無料・登録なし' }),
      h('li', { text: 'PAD の人向け' })),
    h('button', { class: 'sd-btn', type: 'button', onclick: go1 }, '診断をはじめる'),
    h('p', { class: 'sd-note', text: 'かんたん診断（目安）です。' }));
}

// ---------- 質問 ----------
function question() {
  const i = state.i;
  const q = QUESTIONS[i];
  const bar = h('u');
  bar.style.width = `${(i / N) * 100}%`;
  const buttons = q.c.map(([label], k) => h('button', {
    class: 'sd-opt', type: 'button', 'aria-pressed': String(state.answers[i] === k),
    onclick: (e) => pick(k, e.currentTarget),
  }, label));
  return h('section', { class: 'sd-qz' },
    h('div', { class: 'sd-prog', 'aria-label': `${N}問中 ${i + 1}問目` },
      h('span', {}, 'Q', h('b', { text: String(i + 1) }), ` / ${N}`), h('i', {}, bar)),
    h(H2, { class: 'sd-q', 'data-focus': true, tabindex: '-1', text: q.q }),
    h('div', { class: 'sd-opts', role: 'group', 'aria-label': q.q }, buttons),
    h('button', { class: 'sd-back', type: 'button', onclick: back }, '← 戻る'));
}

function pick(k, btn) {
  if (busy) return;
  busy = true;
  state.answers[state.i] = k;
  save();
  for (const b of root.querySelectorAll('.sd-opt')) b.setAttribute('aria-pressed', String(b === btn));
  const bar = root.querySelector('.sd-prog u');
  if (bar) bar.style.width = `${((state.i + 1) / N) * 100}%`;
  // 押した所が光ったのが見えるように、少しだけ待ってから次へ
  setTimeout(() => (state.i + 1 < N ? go('q', state.i + 1) : go('result')), 260);
}

function back() {
  if (busy) return;
  if (state.i > 0) go('q', state.i - 1);
  else go('start', 0);
}

// ---------- 結果 ----------
// X に出すリンクは、どちらで答えても診断ページ（カード画像が診断用）
function shareUrl() { return EMBED ? new URL('shindan/', location.href).href.split('#')[0] : location.origin + location.pathname; }

// 「1対1」「1目盛り」「1か所」などが2行に分かれないようにする
const KEEP = /(\d+対\d+|\d+目盛り|\d+か所|\d+週間|\d+時間)/;
function keep(text) {
  return text.split(KEEP).filter(Boolean).map((t) => (new RegExp(`^${KEEP.source}$`).test(t) ? h('span', { class: 'sd-nw', text: t }) : t));
}
// 見出しは「。」で行を分ける（「感度は合っています。」／「でも、…」）
function sentences(text) {
  const parts = text.split(/(?<=。)/).filter(Boolean);
  return parts.flatMap((t, k) => (k ? [h('br'), t] : [t]));
}

function result() {
  if (state.answers.some((a) => a == null)) { state = fresh(); return start(); } // 答えが足りないときは最初から
  const type = resultType(state.answers);
  const r = RESULTS[type];
  imgFile = null;
  makeImage(r).then((f) => { imgFile = f; }).catch(() => { imgFile = null; });

  const msg = h('p', { class: 'sd-saved', role: 'status' });
  const xUrl = `https://x.com/intent/post?text=${encodeURIComponent(COMMON.share(r.name))}&url=${encodeURIComponent(shareUrl())}`;
  return h('section', { class: 'sd-rs', 'data-type': type },
    h('p', { class: 'sd-you', text: 'あなたは' }),
    h(H1, { class: 'sd-name', 'data-focus': true, tabindex: '-1', text: r.name }),
    h('p', { class: 'sd-head' }, ...sentences(r.head)),
    h('p', { class: 'sd-body', text: r.body }),
    h('div', { class: 'sd-box' }, h(H2, { text: '自分でできること' }), h('p', {}, ...keep(r.self))),
    h('div', { class: 'sd-box' }, h(H2, { text: 'コーチングでは' }), h('p', {}, ...keep(r.coach))),
    h('div', { class: 'sd-common' },
      h('p', { class: 'sd-note', text: COMMON.note }),
      h('p', { class: 'sd-offer' }, ...keep(COMMON.offer)),
      h('p', { class: 'sd-price', text: COMMON.price }),
      // 「受けられるか、」で行を分ける（枠がせまいと「へ」だけが次の行に落ちるため）
      h('a', { class: 'sd-btn', href: EMBED ? '#apply' : COMMON.ctaHref }, ...COMMON.cta.split(/(?<=、)/).flatMap((t, k) => (k ? [h('br'), t] : [t])), h('small', { text: 'お金はかかりません' })),
      h('div', { class: 'sd-acts' },
        h('button', { class: 'sd-btn sd-line', type: 'button', onclick: () => saveImage(r, msg) }, '画像を保存'),
        h('a', { class: 'sd-btn sd-line', href: xUrl, target: '_blank', rel: 'noopener' }, 'X にポストする'),
        h('button', { class: 'sd-btn sd-line sd-again', type: 'button', onclick: () => { state = fresh(); go('start', 0); } }, 'もう一度')),
      msg));
}

// ---------- 結果の画像（1200×675。X に出したとき切れずに見える横長） ----------
const W = 1200, H = 675;
const F_M = '"Shippori Mincho B1", "Yu Mincho", serif';
const F_G = '"Zen Kaku Gothic Antique", "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif';

function wrap(ctx, text, max) {
  const lines = [];
  let cur = '';
  for (const ch of text) {
    if (ctx.measureText(cur + ch).width > max && cur) {
      // 「、。」などで行が始まらないようにする
      if ('、。）」』・'.includes(ch)) { cur += ch; continue; }
      lines.push(cur);
      cur = ch;
    } else cur += ch;
  }
  if (cur) lines.push(cur);
  return lines;
}

async function makeImage(r) {
  const brand = 'YutaRooonのAPEX感度コーチング　@Coaching_yutaro';
  try {
    await Promise.all([
      document.fonts.load(`600 100px "Shippori Mincho B1"`, r.name + r.head + 'あなたは'),
      document.fonts.load(`700 30px "Zen Kaku Gothic Antique"`, 'AIMかんたん診断' + brand),
      document.fonts.load(`400 26px "Zen Kaku Gothic Antique"`, brand + 'あなたは'),
    ]);
  } catch (e) { /* 字が読めなくても、ふつうの字で作る */ }
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f7f4ef'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(28, 28, W - 56, H - 56);
  ctx.strokeStyle = '#a8873f'; ctx.lineWidth = 2; ctx.strokeRect(40, 40, W - 80, H - 80);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#8c2f2c'; ctx.font = `700 30px ${F_G}`;
  ctx.fillText('AIMかんたん診断', 90, 122);
  ctx.fillStyle = '#756e66'; ctx.font = `400 30px ${F_G}`;
  ctx.fillText('あなたは', 90, 212);
  ctx.fillStyle = '#8c2f2c'; ctx.font = `600 100px ${F_M}`;
  ctx.fillText(r.name, 84, 322);
  ctx.fillStyle = '#22201e'; ctx.fillRect(90, 362, W - 180, 2);
  ctx.font = `600 36px ${F_M}`;
  // 「。」で行を分けてから、はみ出す所だけ折り返す（「に」だけが次の行に落ちないように）
  const lines = r.head.split(/(?<=。)/).filter(Boolean).flatMap((t) => wrap(ctx, t, W - 180));
  lines.slice(0, 2).forEach((line, k) => ctx.fillText(line, 90, 428 + k * 56));
  ctx.fillStyle = '#e6e0d6'; ctx.fillRect(90, 548, W - 180, 1);
  ctx.fillStyle = '#756e66'; ctx.font = `400 26px ${F_G}`;
  ctx.fillText(brand, 90, 596);
  const blob = await new Promise((ok, ng) => c.toBlob((b) => (b ? ok(b) : ng(new Error('画像を作れませんでした'))), 'image/png'));
  return new File([blob], `AIM診断_${r.name}.png`, { type: 'image/png' });
}

async function saveImage(r, msg) {
  msg.textContent = '';
  let f = imgFile;
  if (!f) {
    try { f = await makeImage(r); } catch (e) { msg.textContent = '画像を作れませんでした。画面を撮って保存してください。'; return; }
  }
  // スマホ（指で触る画面）：保存の画面（共有のメニュー）を出す。iPhone はここから「画像を保存」
  // パソコンは共有のメニューを出さずに、そのままダウンロードする
  const touch = matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.canShare && navigator.canShare({ files: [f] })) {
    try { await navigator.share({ files: [f] }); return; } catch (e) {
      if (e && e.name === 'AbortError') return; // 自分で閉じたとき
    }
  }
  // パソコンなど：そのままダウンロード
  const url = URL.createObjectURL(f);
  const a = h('a', { href: url, download: f.name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  msg.textContent = '画像を保存しました。';
}

render(false);
