// 학생증 스캔 시제품 — 테스트 데이터만, 서버에 아무것도 보내지 않아요 (기록은 이 휴대폰 브라우저에만 저장)
import { decodeImageData, drawBarcode, encode128, encode39, encodeITF } from './barcode.js';

// ───────── 테스트 학생 (실제 학생 아님) ─────────
const STUDENTS = [
  { no: '100066', name: '김테스트', cls: 'Somnium (테스트반)', start: '15:00', fmt: 'Code 128' },
  { no: '100067', name: '박연습', cls: 'Verta (테스트반)', start: '16:30', fmt: 'Code 128' },
  { no: '100068', name: '이샘플', cls: 'Phonics (테스트반)', start: '14:00', fmt: 'Code 39' },
  { no: '100069', name: '정예시', cls: 'Interstella (테스트반)', start: '17:00', fmt: 'ITF' },
  { no: '100070', name: '최시험', cls: 'Silver Stella (테스트반)', start: '18:00', fmt: 'Code 128' },
];
const ACTIONS = { arrive: '등원·출석', homework: '숙제 확인', leave: '하원' };
const HW = { done: '다 해 왔어요', part: '일부만 해 왔어요', none: '안 해 왔어요' };
const LATE_MIN = 5; // 수업 시작 5분 넘으면 지각

const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, '0');
const now = () => new Date();
const today = (d = now()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hhmm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const hhmmss = (d) => `${hhmm(d)}:${pad(d.getSeconds())}`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ───────── 기록 (이 브라우저에만) ─────────
const KEY = 'scanTest:v1';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const save = (db) => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* 저장 공간 없음 */ } };
const dayRecs = () => (load()[today()] || {});
function putRec(no, action, rec) {
  const db = load();
  const d = (db[today()] ||= {});
  d[`${no}|${action}`] = rec;
  save(db);
}

// 바코드 값 → 학생 번호 (숫자만, 앞뒤 공백·체크 문자 정리)
function findStudent(raw) {
  const s = String(raw || '').trim().toUpperCase();
  const digits = s.replace(/\D/g, '');
  return STUDENTS.find((x) => x.no === s || x.no === digits || x.no === digits.replace(/^0+/, '')) || null;
}

// ───────── 화면 ─────────
let mode = 'arrive';
function setMode(m) {
  mode = m;
  for (const b of $('modes').children) b.setAttribute('aria-pressed', String(b.dataset.mode === m));
  const hint = $('hint');
  hint.className = 'hint' + (m === 'homework' ? ' hw' : '');
  hint.textContent = m === 'arrive' ? '학생이 들어올 때 스캔하면 등원 시간이 기록돼요. 수업 시작 5분이 지나면 지각으로 표시돼요.'
    : m === 'homework' ? '숙제를 먼저 직접 확인한 뒤 스캔하세요. 스캔하면 "다 해 옴 / 일부 / 안 해 옴"을 고르는 창이 떠요. 스캔만으로는 완료되지 않아요.'
      : '학생이 나갈 때 스캔하면 하원 시간이 기록돼요.';
  showIdle();
}
$('modes').addEventListener('click', (e) => { const b = e.target.closest('.mode'); if (b) setMode(b.dataset.mode); });

function showIdle() {
  const r = $('result');
  r.className = 'result idle';
  r.textContent = `[${ACTIONS[mode]}] 카메라로 스캔하거나 아래에 학생 번호를 입력하세요`;
}
function show(kind, { name = '', cls = '', msg = '', sub = '' }) {
  const r = $('result');
  r.className = `result ${kind}`;
  r.innerHTML = `${name ? `<div class="name">${esc(name)}</div>` : ''}${cls ? `<div class="cls">${esc(cls)}</div>` : ''}<div class="msg">${esc(msg)}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}`;
}
function renderLog() {
  const recs = dayRecs();
  const rows = Object.entries(recs).map(([k, v]) => { const [no, action] = k.split('|'); return { no, action, ...v }; })
    .sort((a, b) => (b.iso || '').localeCompare(a.iso || ''));
  $('log').innerHTML = rows.length ? rows.map((r) => {
    const st = STUDENTS.find((s) => s.no === r.no) || { name: r.no };
    const tag = r.action === 'arrive' ? (r.late ? '<span class="tag late">지각</span>' : '<span class="tag done">출석</span>')
      : r.action === 'homework' ? `<span class="tag ${r.hw === 'done' ? 'done' : r.hw === 'part' ? 'late' : 'no'}">${esc(HW[r.hw])}</span>` : '<span class="tag">하원</span>';
    return `<li><span class="t">${esc(r.at.slice(0, 5))}</span><span class="a">${esc(ACTIONS[r.action])}</span><b>${esc(st.name)}</b> ${tag}</li>`;
  }).join('') : '<li class="muted" style="color:var(--muted)">아직 기록이 없어요</li>';
}

// 소리·진동 (성공 / 이미 처리 / 오류)
let actx = null;
function beep(kind) {
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    const tones = kind === 'ok' ? [[880, 0.09]] : kind === 'dup' ? [[520, 0.1], [520, 0.1]] : [[220, 0.25]];
    let t = actx.currentTime;
    for (const [f, d] of tones) {
      const o = actx.createOscillator(), g = actx.createGain();
      o.frequency.value = f; g.gain.value = 0.15; o.connect(g); g.connect(actx.destination);
      o.start(t); o.stop(t + d); t += d + 0.06;
    }
  } catch { /* 소리 없이 */ }
  try { navigator.vibrate && navigator.vibrate(kind === 'ok' ? 80 : kind === 'dup' ? [60, 60, 60] : 300); } catch { /* */ }
}

// ───────── 처리 ─────────
let busy = false;
function handle(raw, via) {
  if (busy) return;
  const st = findStudent(raw);
  if (!st) {
    show('err', { msg: '학생을 찾을 수 없어요', sub: `읽은 번호: ${raw || '(없음)'} — 번호를 확인하고 아래에 직접 입력해 주세요.` });
    beep('err');
    $('manual').classList.add('flash'); setTimeout(() => $('manual').classList.remove('flash'), 1500);
    return;
  }
  const key = `${st.no}|${mode}`;
  const prev = dayRecs()[key];
  if (prev) {
    const what = mode === 'homework' ? `숙제 확인 (${HW[prev.hw]})` : ACTIONS[mode];
    show('dup', { name: st.name, cls: st.cls, msg: '이미 처리됐어요', sub: `오늘 ${prev.at.slice(0, 5)}에 ${what}으로 기록돼 있어요. 다시 기록하지 않았어요.` });
    beep('dup');
    return;
  }
  const t = now();
  if (mode === 'homework') { askHomework(st, t, via); return; }
  const rec = { at: hhmmss(t), iso: t.toISOString(), via };
  let msg = '', sub = '';
  if (mode === 'arrive') {
    const [h, m] = st.start.split(':').map(Number);
    const startAt = new Date(t); startAt.setHours(h, m + LATE_MIN, 0, 0);
    rec.late = t > startAt;
    msg = rec.late ? `지각 등원 · ${hhmm(t)}` : `출석 · ${hhmm(t)}`;
    sub = `수업 ${st.start} 시작 · 실제 연결 시: 오늘 수업 출결에 "${rec.late ? '지각' : '출석'}"과 등원 시간이 들어가요.`;
  } else {
    const arrived = dayRecs()[`${st.no}|arrive`];
    msg = `하원 · ${hhmm(t)}`;
    sub = arrived ? `등원 ${arrived.at.slice(0, 5)} → 하원 ${hhmm(t)}` : '오늘 등원 기록이 없어요. 등원 스캔을 빠뜨렸는지 확인해 주세요.';
  }
  putRec(st.no, mode, rec);
  show('ok', { name: st.name, cls: st.cls, msg, sub });
  beep('ok');
  renderLog();
}

function askHomework(st, t, via) {
  busy = true;
  const bg = document.createElement('div');
  bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet" role="dialog" aria-label="숙제 확인 결과">
    <div class="name">${esc(st.name)}</div><div class="cls" style="color:var(--ink-2)">${esc(st.cls)}</div>
    <div style="margin-top:8px;font-weight:650">숙제를 확인한 결과를 골라 주세요</div>
    <div class="choices">
      <button class="c-done" data-v="done">✓ 다 해 왔어요</button>
      <button class="c-part" data-v="part">△ 일부만 해 왔어요</button>
      <button class="c-no" data-v="none">✕ 안 해 왔어요</button>
      <button data-v="">취소 (기록 안 함)</button>
    </div></div>`;
  const close = () => { bg.remove(); busy = false; };
  bg.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b && e.target !== bg) return;
    const v = b ? b.dataset.v : '';
    close();
    if (!v) { show('idle', { name: st.name, msg: '숙제 확인을 취소했어요. 기록하지 않았어요.' }); return; }
    putRec(st.no, 'homework', { at: hhmmss(t), iso: t.toISOString(), via, hw: v });
    show(v === 'done' ? 'ok' : 'dup', { name: st.name, cls: st.cls, msg: `숙제: ${HW[v]}`, sub: `${hhmm(t)} 확인 · 실제 연결 시: 오늘 수업의 숙제 칸에 들어가요.` });
    beep(v === 'done' ? 'ok' : 'dup');
    renderLog();
  });
  document.body.appendChild(bg);
  bg.querySelector('.c-done').focus();
}

$('manual').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('num').value.trim();
  if (!v) { $('num').focus(); return; }
  handle(v, 'manual');
  $('num').value = '';
});
$('reset').addEventListener('click', () => { if (confirm('이 휴대폰의 테스트 기록을 모두 지울까요?')) { localStorage.removeItem(KEY); renderLog(); showIdle(); } });

// ───────── 카메라 ─────────
let stream = null, detector = null, timer = null, lastHit = { text: '', at: 0 }, pending = { text: '', at: 0 };
const canvas = document.createElement('canvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });

async function pickEngine() {
  if ('BarcodeDetector' in window) {
    try {
      const fmts = await window.BarcodeDetector.getSupportedFormats();
      const want = ['code_128', 'code_39', 'itf', 'codabar', 'ean_13', 'ean_8', 'code_93'].filter((f) => fmts.includes(f));
      if (want.length) { detector = new window.BarcodeDetector({ formats: want }); $('engine').textContent = `휴대폰 기본 바코드 인식 (${want.join(', ')})`; return; }
    } catch { /* 아래로 */ }
  }
  $('engine').textContent = '앱 자체 해독기 (Code 128 · Code 39 · ITF)';
}

function state(text) { const el = $('state'); el.hidden = !text; el.textContent = text || ''; }

async function startCam() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    $('over').innerHTML = '<div>이 브라우저에서는 카메라를 쓸 수 없어요.<br>크롬(안드로이드)이나 사파리(아이폰)로 열어 주세요.<br>카카오톡 안에서 열었다면 오른쪽 위 메뉴 → "다른 브라우저로 열기"</div>';
    return;
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
  } catch (e) {
    const denied = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
    $('over').innerHTML = `<div>${denied ? '카메라 권한이 막혀 있어요.<br>주소창 왼쪽 자물쇠(또는 "aA") → 카메라 → 허용으로 바꾼 뒤 새로고침해 주세요.' : `카메라를 켜지 못했어요 (${esc(e && e.name || e)}).`}<br>그동안은 아래에 학생 번호를 직접 입력할 수 있어요.</div><button class="btn primary" id="retry">다시 시도</button>`;
    $('retry').onclick = () => location.reload();
    return;
  }
  const v = $('video');
  v.srcObject = stream;
  await v.play().catch(() => {});
  $('over').hidden = true; $('guide').hidden = false; $('tools').hidden = false;
  const track = stream.getVideoTracks()[0];
  try {
    const caps = track.getCapabilities ? track.getCapabilities() : {};
    if (caps.torch) {
      let on = false;
      $('torch').hidden = false;
      $('torch').onclick = async () => { on = !on; await track.applyConstraints({ advanced: [{ torch: on }] }).catch(() => {}); $('torch').textContent = on ? '플래시 끄기' : '플래시'; };
    }
    if (caps.focusMode && caps.focusMode.includes('continuous')) await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
  } catch { /* 지원 안 함 */ }
  state('바코드를 찾는 중…');
  loop();
}
function stopCam() {
  clearTimeout(timer); timer = null;
  if (stream) for (const t of stream.getTracks()) t.stop();
  stream = null;
  $('over').hidden = false; $('guide').hidden = true; $('tools').hidden = true; state('');
  $('over').innerHTML = '<div>카메라가 꺼져 있어요</div><button class="btn primary" id="start2">카메라 켜기</button>';
  $('start2').onclick = startCam;
}
$('start').onclick = startCam;
$('stop').onclick = stopCam;
document.addEventListener('visibilitychange', () => { if (document.hidden && stream) stopCam(); });

async function readFrame() {
  const v = $('video');
  if (!v.videoWidth) return null;
  if (detector) {
    const found = await detector.detect(v).catch(() => []);
    const b = found.find((x) => x.rawValue);
    return b ? { text: b.rawValue, format: b.format } : null;
  }
  // 안내 칸(가운데 가로 띠) 부분만 잘라서 읽어요
  const vw = v.videoWidth, vh = v.videoHeight;
  const sx = vw * 0.04, sw = vw * 0.92, sy = vh * 0.25, sh = vh * 0.5;
  const scale = Math.min(1, 1100 / sw);
  canvas.width = Math.round(sw * scale); canvas.height = Math.round(sh * scale);
  ctx.drawImage(v, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  return decodeImageData(ctx.getImageData(0, 0, canvas.width, canvas.height));
}

async function loop() {
  if (!stream) return;
  try {
    if (!busy) {
      const r = await readFrame();
      const t = Date.now();
      if (r && r.text) {
        // 약하게 읽힌 값은 연속 두 번 같아야 인정
        const sure = !r.weak || (pending.text === r.text && t - pending.at < 1500);
        pending = { text: r.text, at: t };
        // 같은 학생증을 계속 비추고 있으면 4초 동안은 다시 처리하지 않아요
        if (sure && !(lastHit.text === r.text && t - lastHit.at < 4000)) {
          lastHit = { text: r.text, at: t };
          state(`읽음: ${r.text}`);
          handle(r.text, 'scan');
        }
      }
    }
  } catch (e) { console.warn(e); }
  timer = setTimeout(loop, detector ? 150 : 110);
}

// ───────── 테스트 학생증 ─────────
function drawCards() {
  const box = $('idcards');
  for (const s of STUDENTS) {
    const c = document.createElement('canvas');
    const w = s.fmt === 'Code 39' ? encode39(s.no) : s.fmt === 'ITF' ? encodeITF(s.no) : encode128(s.no);
    drawBarcode(c, w, { module: 3, height: 90, label: s.no });
    const d = document.createElement('div');
    d.className = 'idcard';
    d.innerHTML = `<b>${esc(s.name)}</b><div style="color:var(--muted);font-size:12px">${esc(s.cls)} · ${esc(s.fmt)}</div>`;
    d.appendChild(c);
    box.appendChild(d);
  }
}

// 테스트용 (자동 검사에서 씀)
window.__scanTest = { handle, findStudent, setMode, decodeImageData };

setMode('arrive');
renderLog();
drawCards();
pickEngine();
