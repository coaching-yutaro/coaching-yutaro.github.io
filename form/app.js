// 一番下のアンケートの動き：質問を出す・空なら赤い字・送信
import { QUESTIONS, FORM_ACTION } from './questions.js';
import { validate, buildPayload } from './logic.js';

const STORE = 'kando-apply-v1';
const DONE_TITLE = 'アンケートを受け付けました';
const DONE_MSG = 'アンケートありがとうございます。エイムを良くできると思った方に、@Coaching_yutaro から DM でご連絡します。DM が届かない場合は、今回はお受けできなかったということになります。';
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
  return [h('span', { text: q.title }), q.required ? h('span', { class: 'req', 'aria-hidden': 'true', text: '＊' }) : null];
}

function renderQuestion(q) {
  const id = `q-${q.entry}`;
  const errId = `err-${q.entry}`;
  const helpId = `help-${q.entry}`;
  const value = answers[q.entry] ?? '';
  const help = q.help ? h('span', { class: 'help', id: helpId, text: q.help }) : null;
  const err = h('p', { class: 'err', id: errId, 'aria-live': 'polite' });
  const described = [help ? helpId : null, errId].filter(Boolean).join(' ');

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
    box.append(...[h('label', { for: id }, titleNodes(q)), help, ctrl, err].filter(Boolean));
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
