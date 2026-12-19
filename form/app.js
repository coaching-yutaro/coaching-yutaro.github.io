// 一番下のアンケートの動き：質問を出す・空なら赤い字・送信
import { QUESTIONS, FORM_ACTION } from './questions.js';
import { validate, buildPayload } from './logic.js';

const STORE = 'kando-apply-v1';
const DONE_TITLE = 'アンケートを受け付けました';
const DONE_MSG = 'アンケートありがとうございます。AIMを良くできると思った方に、@Coaching_yutaro から DM でご連絡します。DM が届かない場合は、今回はお受けできなかったということになります。';
const SEND_ERR = '送信できませんでした。通信の状態を確かめて、もう一度押してください。';
const NOT_READY = 'いまは申し込みの準備中です。少しあとで、もう一度お試しください。';
const BTN = 'この内容で申し込む';
const DRY = new URLSearchParams(location.search).has('dry'); // 確認用：送らずに完了の文まで進む

const root = document.getElementById('form-root');
let answers = load();
let sending = false;

function load() {
  try {
    const s = JSON.parse(sessionStorage.getItem(STORE));
    if (s && typeof s === 'object') return s;
  } catch (e) { /* 読めなければ空から */ }
  return {};
}
function save() {
  try { sessionStorage.setItem(STORE, JSON.stringify(answers)); } catch (e) { /* 保存できなくても続ける */ }
}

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

function setAnswer(q, value, box) {
  answers[q.entry] = value;
  save();
  if (box.classList.contains('has-err')) showErr(box, '');
}
function showErr(box, msg) {
  box.classList.toggle('has-err', !!msg);
  box.querySelector('.err').textContent = msg;
}
function titleNodes(q) {
  return [h('span', { text: q.title }), (q.required || q.must) ? h('span', { class: 'req', 'aria-hidden': 'true', text: '＊' }) : null];
}

// ---------- 希望の日時：ホットペッパーのように、都合のよい時間を表から全部 ○ で選ぶ（本人 2026-12-15） ----------
const WD = ['日', '月', '火', '水', '木', '金', '土'];
const HOURS = Array.from({ length: 14 }, (_, i) => 10 + i); // 10時〜23時に始める
const DAYS = (() => { const out = []; const d0 = new Date(); d0.setHours(0, 0, 0, 0); for (let i = 1; i <= 14; i++) { const d = new Date(d0); d.setDate(d0.getDate() + i); out.push(d); } return out; })();
const dayKey = (d) => `${d.getMonth() + 1}/${d.getDate()}`;
const dayLabel = (d) => `${dayKey(d)}(${WD[d.getDay()]})`;

function slotsText(sel, note) {
  const lines = DAYS.map((d) => {
    const hs = HOURS.filter((hh) => sel.has(`${dayKey(d)}|${hh}`));
    return hs.length ? `${dayLabel(d)}　${hs.map((hh) => hh + '時').join('・')}` : '';
  }).filter(Boolean);
  if (note.trim()) lines.push('メモ：' + note.trim());
  return lines.join('\n');
}

// 本人「a がいいね」（2026-12-16）→ 98マスの表をやめて、日付を1つ選ぶと、その日の時間だけが大きなボタンで出る形（予約サイトと同じ）。
// フォームに届く文（slotsText）は前と同じ「12/19(土)　13時・14時」の一覧
const BANDS = [['昼', '10〜15時', [10, 11, 12, 13, 14, 15]], ['夕方', '16〜18時', [16, 17, 18]], ['夜', '19〜23時', [19, 20, 21, 22, 23]]];

function renderSlots(q, help, err) {
  const sel = new Set(Array.isArray(answers.__slots) ? answers.__slots : []);
  let note = typeof answers.__slotNote === 'string' ? answers.__slotNote : '';
  const hoursOf = (d) => HOURS.filter((hh) => sel.has(`${dayKey(d)}|${hh}`));
  let cur = Math.max(0, DAYS.findIndex((d) => hoursOf(d).length > 0));
  let focusKey = null; // 押したボタンに、描き直したあともカーソルを戻す
  const box = h('div', { class: 'field slots', 'data-entry': q.entry });
  const days = h('div', { class: 'slot-days', role: 'group', 'aria-label': '日付' });
  const times = h('div', { class: 'slot-times' });
  const sum = h('p', { class: 'slot-sum', 'aria-live': 'polite' });
  const picked = h('div', { class: 'slot-picked' });
  const update = () => {
    answers.__slots = [...sel];
    answers.__slotNote = note;
    setAnswer(q, slotsText(sel, note), box);
  };
  const draw = () => {
    days.replaceChildren(...DAYS.map((d, i) => {
      const n = hoursOf(d).length;
      return h('button', { type: 'button', class: 'slot-day' + (d.getDay() === 6 ? ' sat' : d.getDay() === 0 ? ' sun' : ''), 'data-k': `day${i}`, 'aria-pressed': i === cur ? 'true' : 'false', 'aria-label': `${dayLabel(d)}${n ? `（${n}つ選択）` : ''}`, onclick: () => { cur = i; focusKey = `day${i}`; draw(); } },
        h('span', { class: 'd', text: dayKey(d) }), h('span', { class: 'w', text: WD[d.getDay()] }), n ? h('span', { class: 'c', text: String(n) }) : null);
    }));
    const d = DAYS[cur];
    const n = hoursOf(d).length;
    times.replaceChildren(
      h('div', { class: 'slot-head' },
        h('span', { text: `${dayLabel(d)} の都合のいい時間` }),
        h('button', { type: 'button', class: 'slot-all', 'data-k': 'all', text: n ? 'この日を全部はずす' : 'この日は全部OK', onclick: () => { HOURS.forEach((hh) => { const k = `${dayKey(d)}|${hh}`; if (n) sel.delete(k); else sel.add(k); }); focusKey = 'all'; update(); draw(); } })),
      ...BANDS.map(([name, span, hs]) => h('div', { class: 'slot-band' },
        h('span', { class: 'slot-band-h', text: `${name}（${span}）` }),
        h('div', { class: 'slot-chips' }, hs.map((hh) => {
          const k = `${dayKey(d)}|${hh}`;
          return h('button', { type: 'button', class: 'slot', 'data-k': k, 'aria-pressed': sel.has(k) ? 'true' : 'false', 'aria-label': `${dayLabel(d)} ${hh}時`, text: `${hh}:00`, onclick: () => { if (sel.has(k)) sel.delete(k); else sel.add(k); focusKey = k; update(); draw(); } });
        })))));
    sum.textContent = sel.size ? `選んだ時間：${sel.size}つ` : 'まだ選んでいません';
    picked.replaceChildren(...DAYS.filter((dd) => hoursOf(dd).length).map((dd) => {
      const hs = hoursOf(dd);
      return h('span', { class: 'slot-pill' }, `${dayLabel(dd)}　${hs.map((x) => x + '時').join('・')}`,
        h('button', { type: 'button', 'aria-label': `${dayLabel(dd)} をはずす`, text: '×', onclick: () => { hs.forEach((hh) => sel.delete(`${dayKey(dd)}|${hh}`)); update(); draw(); } }));
    }));
    if (focusKey) { const el = box.querySelector(`[data-k="${focusKey}"]`); if (el) el.focus({ preventScroll: true }); focusKey = null; }
  };
  const noteId = `q-${q.entry}-note`;
  const noteInput = h('input', { type: 'text', id: noteId, placeholder: '例：水曜日ならいつでも大丈夫です', autocomplete: 'off' });
  noteInput.value = note;
  noteInput.addEventListener('input', () => { note = noteInput.value; update(); });
  box.append(
    h('span', { class: 'label' }, titleNodes(q)),
    h('span', { class: 'help', text: '日付を選んでから、コーチングを始められる時間をすべてタップしてください。いただいた中から日程を決めて、DM でご連絡します。' }),
    days, times, sum, picked,
    h('label', { class: 'slot-note', for: noteId }, h('span', { text: 'ほかに伝えたいこと（なくても大丈夫です）' }), noteInput),
    err);
  draw();
  return box;
}

// ---------- X の ID：プロフィールのスクショから読み取る（画像はスマホの中で読むだけで、どこにも送らない） ----------
const TESS = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
function loadTess() {
  if (window.Tesseract) return Promise.resolve();
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = TESS; s.onload = res; s.onerror = () => rej(new Error('load')); document.head.append(s); });
}
// 読む前に、白い背景に黒い字へ（X の黒い画面・灰色の小さい字でも読めるように）。大きさもそろえる
async function prepImage(file) {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  const scale = Math.min(3, Math.max(1, 1600 / img.naturalWidth));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height); const px = d.data;
  let sum = 0; for (let i = 0; i < px.length; i += 4) sum += (px[i] + px[i + 1] + px[i + 2]) / 3;
  const dark = sum / (px.length / 4) < 128;
  for (let i = 0; i < px.length; i += 4) {
    let v = (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114);
    if (dark) v = 255 - v;
    v = v < 170 ? 0 : 255; // 灰色の字も黒にする
    px[i] = px[i + 1] = px[i + 2] = v;
  }
  g.putImageData(d, 0, 0);
  URL.revokeObjectURL(img.src);
  return c;
}
async function readXId(file) {
  await loadTess();
  const { data } = await window.Tesseract.recognize(await prepImage(file), 'eng');
  const ids = [...data.text.matchAll(/@\s?([A-Za-z0-9_]{2,15})/g)].map((m) => m[1]).filter((x) => x.toLowerCase() !== 'coaching_yutaro');
  window.__ocrText = data.text; // 確かめ用
  return ids[0] || '';
}
function shotPicker(q, ctrl, box) {
  const fid = `q-${q.entry}-shot`;
  const file = h('input', { type: 'file', id: fid, accept: 'image/*', class: 'xshot-file' });
  const msg = h('span', { class: 'xshot-msg', 'aria-live': 'polite' });
  file.addEventListener('change', async () => {
    const f = file.files && file.files[0];
    if (!f) return;
    msg.textContent = '読み取っています…（10秒ほどかかります）';
    try {
      const xid = await readXId(f);
      if (xid) { ctrl.value = '@' + xid; setAnswer(q, ctrl.value, box); msg.textContent = `読み取った ID：@${xid}　ちがっていたら、上の欄で直してください`; }
      else msg.textContent = 'ID を読み取れませんでした。上の欄に入力してください';
    } catch (e) {
      msg.textContent = '読み取れませんでした。通信の状態を確かめるか、上の欄に入力してください';
    }
    file.value = '';
  });
  return h('div', { class: 'xshot' }, h('label', { class: 'xshot-btn', for: fid, text: 'プロフィールのスクショから読み取る' }), file, msg);
}

// お支払い方法：PayPay・銀行振込・その他（その他を選ぶと、何で払うかを書く欄が出る）。届く文は「PayPay」「銀行振込」「その他：〇〇」
function renderPay(q, help, err, described) {
  const id = `q-${q.entry}`;
  const box = h('fieldset', { class: 'field pay', 'data-entry': q.entry, 'aria-describedby': described });
  const saved = String(answers[q.entry] ?? '');
  let picked = saved.startsWith('その他') ? 'その他' : saved;
  const other = h('input', { type: 'text', id: `${id}-other`, class: 'pay-other', placeholder: '例：Amazon ギフト券', autocomplete: 'off', 'aria-label': 'その他の支払い方法' });
  other.value = saved.startsWith('その他：') ? saved.slice(4) : '';
  const value = () => (picked === 'その他' ? `その他：${other.value.trim()}` : picked);
  const sync = () => { other.hidden = picked !== 'その他'; setAnswer(q, value(), box); };
  box.append(h('legend', { class: 'label' }, titleNodes(q)));
  if (help) box.append(help);
  q.pay.forEach((c, n) => {
    const input = h('input', { type: 'radio', name: id, id: `${id}-${n}`, value: c, checked: picked === c });
    input.addEventListener('change', () => { picked = c; sync(); if (c === 'その他') other.focus(); });
    box.append(h('label', { class: 'choice', for: input.id }, input, h('span', { text: c })));
  });
  other.addEventListener('input', () => setAnswer(q, value(), box));
  other.hidden = picked !== 'その他';
  box.append(other, err);
  return box;
}

function renderQuestion(q) {
  const id = `q-${q.entry}`;
  const errId = `err-${q.entry}`;
  const helpId = `help-${q.entry}`;
  const value = answers[q.entry] ?? '';
  const help = q.help ? h('span', { class: 'help', id: helpId, text: q.help }) : null;
  const err = h('p', { class: 'err', id: errId, 'aria-live': 'polite' });
  const described = [help ? helpId : null, errId].filter(Boolean).join(' ');

  if (q.title === '希望の日時') return renderSlots(q, help, err);
  if (q.pay) return renderPay(q, help, err, described);

  if (q.type === 'text' || q.type === 'para' || q.type === 'list') {
    const box = h('div', { class: 'field', 'data-entry': q.entry });
    let ctrl;
    if (q.type === 'list') {
      ctrl = h('select', { id, class: value ? null : 'is-empty', 'aria-required': 'true', 'aria-describedby': described },
        h('option', { value: '', text: '選んでください' }),
        q.choices.map((c) => h('option', { value: c, text: c, selected: value === c })));
      ctrl.addEventListener('change', () => { ctrl.classList.toggle('is-empty', !ctrl.value); setAnswer(q, ctrl.value, box); });
    } else {
      const isX = q.title === 'X の ID';
      ctrl = h(q.type === 'para' ? 'textarea' : 'input', {
        id, type: q.type === 'text' ? 'text' : null, placeholder: q.placeholder || null,
        'aria-required': 'true', 'aria-describedby': described, autocomplete: 'off',
        autocapitalize: isX ? 'off' : null, spellcheck: isX ? 'false' : null, inputmode: isX ? 'email' : null,
        rows: q.type === 'para' ? 3 : null,
      });
      ctrl.value = value;
      ctrl.addEventListener('input', () => setAnswer(q, ctrl.value, box));
    }
    const extra = q.title === 'X の ID' ? shotPicker(q, ctrl, box) : null;
    box.append(...[h('label', { for: id }, titleNodes(q)), help, ctrl, extra, err].filter(Boolean));
    return box;
  }

  // コース（丸）と、DM の設定（チェック1つ）
  const box = h('fieldset', { class: 'field', 'data-entry': q.entry, 'aria-describedby': described });
  box.append(h('legend', { class: 'label' }, titleNodes(q)));
  if (help) box.append(help);
  const agree = q.type === 'agree';
  const inputs = [];
  q.choices.forEach((c, n) => {
    const input = h('input', { type: agree ? 'checkbox' : 'radio', name: id, id: `${id}-${n}`, value: c, checked: value === c });
    input.addEventListener('change', () => {
      const picked = inputs.find((i) => i.checked);
      setAnswer(q, picked ? picked.value : '', box);
    });
    inputs.push(input);
    box.append(h('label', { class: 'choice', for: input.id }, input, h('span', { text: c })));
  });
  box.append(err);
  return box;
}

// 上に貼りついているもの（上のバー・章の帯・読んだところの線）の高さの合計。まちがいの所へ動くとき、これに隠れないようにする
function headerHeight() {
  return ['.bar', '.chap', '.prog'].reduce((sum, s) => {
    const el = document.querySelector(s);
    return sum + (el && getComputedStyle(el).position === 'sticky' ? el.getBoundingClientRect().height : 0);
  }, 0);
}

function check(form) {
  const errs = validate(answers);
  let first = null;
  for (const q of QUESTIONS) {
    const box = form.querySelector(`[data-entry="${q.entry}"]`);
    showErr(box, errs[q.entry] || '');
    if (errs[q.entry] && !first) first = box;
  }
  if (!first) return true;
  window.scrollTo({ top: first.getBoundingClientRect().top + window.scrollY - headerHeight() - 16 });
  const f = first.querySelector('input, select, textarea');
  if (f) f.focus({ preventScroll: true });
  return false;
}

async function send(form, btn, sendErr) {
  if (sending) return;
  if (!check(form)) return;
  sendErr.textContent = '';
  if (!FORM_ACTION && !DRY) { sendErr.textContent = NOT_READY; return; }
  sending = true;
  btn.disabled = true;
  btn.querySelector('strong').textContent = '送信中…';
  const body = buildPayload(answers);
  try {
    if (DRY) {
      window.__sendCount = (window.__sendCount || 0) + 1;
      window.__lastPayload = body.toString();
      await new Promise((r) => setTimeout(r, 400));
    } else {
      await fetch(FORM_ACTION, { method: 'POST', mode: 'no-cors', body });
    }
    try { sessionStorage.removeItem(STORE); } catch (e) { /* なにもしない */ }
    renderDone();
  } catch (e) {
    sending = false;
    btn.disabled = false;
    btn.querySelector('strong').textContent = BTN;
    sendErr.textContent = SEND_ERR;
  }
}

function renderDone() {
  root.replaceChildren(h('div', { class: 'form done', role: 'status' },
    h('p', { class: 'done-mark', 'aria-hidden': 'true', text: '✓' }),
    h('h3', { text: DONE_TITLE }),
    h('p', { text: DONE_MSG })));
  window.scrollTo({ top: root.getBoundingClientRect().top + window.scrollY - headerHeight() - 16 });
}

function render() {
  const btn = h('button', { class: 'cta', type: 'submit' }, h('div', {}, h('strong', { text: BTN })));
  const sendErr = h('p', { class: 'send-err', 'aria-live': 'polite' });
  const form = h('form', { class: 'form', novalidate: true },
    QUESTIONS.map(renderQuestion), btn, sendErr);
  form.addEventListener('submit', (e) => { e.preventDefault(); send(form, btn, sendErr); });
  root.replaceChildren(form);
}

render();
