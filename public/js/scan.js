// 학원증 스캔 — 등원 · 숙제 확인 · 하원
// 등원·하원은 시각만 기록해요 (출결 체크·지각 알림톡과 연결하지 않아요)
// 숙제 확인은 직원이 숙제를 먼저 본 뒤 스캔하고 결과를 골라야 오늘 수업의 숙제 칸에 들어가요
import { decodeImageData } from './barcode.js';

const ACTIONS = { arrive: '등원', homework: '숙제 확인', leave: '하원' };
const HW = { done: '다 해 왔어요', partial: '일부만 해 왔어요', missing: '안 해 왔어요' };
const HW_TAG = { done: 'done', partial: 'late', missing: 'no' };

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hm = (t) => String(t || '').slice(0, 5);

async function api(path, body) {
  const r = await fetch(path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' } : { credentials: 'same-origin', cache: 'no-store' });
  if (r.status === 401) { $('login').hidden = false; throw new Error('로그인이 필요해요'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || '저장하지 못했어요. 인터넷 연결을 확인해 주세요.');
  return j;
}

// ───────── 화면 ─────────
let mode = 'arrive';
function setMode(m) {
  mode = m;
  for (const b of $('modes').children) b.setAttribute('aria-pressed', String(b.dataset.mode === m));
  const hint = $('hint');
  hint.className = 'hint' + (m === 'homework' ? ' hw' : '');
  hint.textContent = m === 'arrive' ? '학생이 들어올 때 스캔하면 등원 시각이 기록되고 오늘 수업 출석이 체크돼요. 수업 시작 10분이 지나면 "지각"이에요. 학부모 알림은 나가지 않아요.'
    : m === 'homework' ? '숙제를 먼저 직접 확인한 뒤 스캔하세요. 스캔하면 "다 해 옴 / 일부 / 안 해 옴"을 고르는 창이 떠요. 고른 결과가 오늘 수업 숙제 칸에 들어가요.'
      : '학생이 나갈 때 스캔하면 하원 시각이 기록돼요. 학부모 알림은 나가지 않아요.';
  showIdle();
}
$('modes').addEventListener('click', (e) => { const b = e.target.closest('.mode'); if (b) setMode(b.dataset.mode); });

function showIdle() {
  const r = $('result');
  r.className = 'result idle';
  r.textContent = `[${ACTIONS[mode]}] 카메라로 스캔하거나 아래에 학원증 번호를 입력하세요`;
}
function show(kind, { name = '', cls = '', msg = '', sub = '' }) {
  const r = $('result');
  r.className = `result ${kind}`;
  r.innerHTML = `${name ? `<div class="name">${esc(name)}</div>` : ''}${cls ? `<div class="cls">${esc(cls)}</div>` : ''}<div class="msg">${esc(msg)}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}`;
}

let rows = [];
async function loadLog() {
  try { rows = (await api('/api/scan/log')).rows || []; } catch (e) { if (!$('login').hidden) return; }
  renderLog();
}
function renderLog() {
  const n = (k) => rows.filter((r) => r.kind === k).length;
  $('count').textContent = `등원 ${n('arrive')} · 숙제 ${n('homework')} · 하원 ${n('leave')}`;
  $('log').innerHTML = rows.length ? rows.map((r, i) => {
    const tag = r.kind === 'homework' ? `<span class="tag ${HW_TAG[r.hw] || ''}">${esc(HW[r.hw] || '')}</span>` : r.kind === 'arrive' ? '<span class="tag done">등원</span>' : '<span class="tag">하원</span>';
    return `<li><span class="t">${esc(hm(r.at))}</span><span class="a">${esc(ACTIONS[r.kind])}</span><b>${esc(r.name || '')}</b><span class="c">${esc(r.cls || '')}</span> ${tag}<button class="x" data-i="${i}">지우기</button></li>`;
  }).join('') : '<li style="color:var(--muted)">아직 기록이 없어요</li>';
}
$('log').addEventListener('click', async (e) => {
  const b = e.target.closest('.x'); if (!b) return;
  const r = rows[Number(b.dataset.i)]; if (!r) return;
  if (!confirm(`${r.name} 학생의 오늘 ${ACTIONS[r.kind]} 기록을 지울까요?${r.kind === 'homework' ? '\n오늘 수업 숙제 칸도 비워져요.' : r.kind === 'arrive' ? '\n스캔으로 체크된 출석·지각도 비워져요.' : ''}`)) return;
  try { await api('/api/scan/undo', { student_id: r.student_id, kind: r.kind }); await loadLog(); show('idle', { msg: '기록을 지웠어요' }); } catch (err) { alert(err.message); }
});
$('refresh').addEventListener('click', loadLog);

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
const clsOf = (st) => [st.cls, st.time ? `수업 ${st.time}` : ''].filter(Boolean).join(' · ');
async function handle(raw, via) {
  if (busy) return;
  const no = String(raw || '').trim().replace(/\D/g, '');
  if (!no) { show('err', { msg: '번호를 읽지 못했어요', sub: `읽은 값: ${raw || '(없음)'}` }); beep('err'); return; }
  busy = true;
  let r;
  try { r = await api('/api/scan', { card_no: no, kind: mode }); } catch (e) { busy = false; show('err', { msg: e.message }); beep('err'); return; }
  busy = false;
  if (r.notFound) {
    show('err', { msg: '학생을 찾을 수 없어요', sub: `읽은 번호: ${no} — 관리 → 학생에서 이 학생의 학원증 번호를 확인해 주세요.` });
    beep('err');
    $('manual').classList.add('flash'); setTimeout(() => $('manual').classList.remove('flash'), 1500);
    return;
  }
  const st = r.student;
  if (r.needHw) { askHomework(st, r.prev); return; }
  if (r.dup) {
    show('dup', { name: st.name, cls: clsOf(st), msg: '이미 기록됐어요', sub: `오늘 ${hm(r.at)}에 ${ACTIONS[mode]}으로 기록돼 있어요. 다시 기록하지 않았어요.` });
    beep('dup');
    return;
  }
  const ATT = { present: '출석', late: '지각', absent: '결석' };
  const sub = mode === 'arrive' ? (r.att ? `오늘 수업 출석: ${ATT[r.att] || r.att}${r.att === 'late' && r.late ? ` (수업 시작 ${r.late}분 뒤 등원)` : ''}` : '반이 없어 출석 체크는 못 했어요. 등원 시각만 기록했어요.')
    : (r.other ? `등원 ${hm(r.other)} → 하원 ${hm(r.at)}` : '오늘 등원 기록이 없어요. 등원 스캔을 빠뜨렸는지 확인해 주세요.');
  show(r.att === 'late' ? 'dup' : 'ok', { name: st.name, cls: clsOf(st), msg: `${r.att === 'late' ? '지각 등원' : ACTIONS[mode]} · ${hm(r.at)}`, sub });
  beep('ok');
  loadLog();
}

function askHomework(st, prev) {
  busy = true;
  const bg = document.createElement('div');
  bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet" role="dialog" aria-label="숙제 확인 결과">
    <div class="name">${esc(st.name)}</div><div class="cls" style="color:var(--ink-2)">${esc(clsOf(st))}</div>
    ${prev ? `<div class="hint hw" style="margin-top:8px">오늘 ${esc(hm(prev.at))}에 "${esc(HW[prev.hw] || '')}"로 이미 기록돼 있어요. 고르면 바뀌어요.</div>` : ''}
    <div style="margin-top:8px;font-weight:650">숙제를 확인한 결과를 골라 주세요</div>
    <div class="choices">
      <button class="c-done" data-v="done">✓ 다 해 왔어요</button>
      <button class="c-part" data-v="partial">△ 일부만 해 왔어요</button>
      <button class="c-no" data-v="missing">✕ 안 해 왔어요</button>
      <button data-v="">취소 (기록 안 함)</button>
    </div></div>`;
  const close = () => { bg.remove(); busy = false; };
  bg.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b && e.target !== bg) return;
    const v = b ? b.dataset.v : '';
    close();
    if (!v) { show('idle', { name: st.name, msg: '숙제 확인을 취소했어요. 기록하지 않았어요.' }); return; }
    try {
      const r = await api('/api/scan', { card_no: st.card_no, kind: 'homework', hw: v });
      show(v === 'done' ? 'ok' : 'dup', { name: st.name, cls: clsOf(st), msg: `숙제: ${HW[v]}`, sub: `${hm(r.at)} 확인 · 오늘 수업 숙제 칸에 들어갔어요.` });
      beep(v === 'done' ? 'ok' : 'dup');
      loadLog();
    } catch (err) { show('err', { name: st.name, msg: err.message }); beep('err'); }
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


window.__scan = { handle, setMode };

setMode('arrive');
pickEngine();
api('/api/boot').then((b) => { if (b && b.me) $('who').textContent = `${b.me.name || ''}${b.academy ? ` · ${b.academy}` : ''}`; else $('login').hidden = false; }).catch(() => {});
loadLog();
setInterval(() => { if (!document.hidden && !busy) loadLog(); }, 20000);
