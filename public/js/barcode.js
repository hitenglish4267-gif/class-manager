// 학생증 1차원 바코드 읽기 (외부 라이브러리 없음)
// 1) 휴대폰 브라우저에 바코드 인식 기능(BarcodeDetector)이 있으면 그것을 먼저 쓰고 (안드로이드 크롬)
// 2) 없으면(아이폰 사파리 등) 아래 자체 해독기로 화면의 가로·세로 줄을 읽어요: Code 128 · Code 39 · ITF(2 of 5)
// 테스트용으로 바코드 그리기(encode)도 들어 있어요.

// ───────── Code 128 ─────────
// 값 0~105의 막대·빈칸 너비 (모듈 수), 106 = 정지 패턴
const C128 = ['212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112'].map((p) => [...p].map(Number));

/** Code 128 그리기용: 글자 → 막대 너비 목록 (숫자만이면 C, 아니면 B) */
export function encode128(text) {
  const s = String(text);
  const vals = [];
  if (/^\d+$/.test(s) && s.length % 2 === 0) {
    vals.push(105);
    for (let i = 0; i < s.length; i += 2) vals.push(Number(s.slice(i, i + 2)));
  } else {
    vals.push(104);
    for (const ch of s) vals.push(ch.charCodeAt(0) - 32);
  }
  let sum = vals[0];
  for (let i = 1; i < vals.length; i++) sum += vals[i] * i;
  vals.push(sum % 103, 106);
  return vals.flatMap((v) => C128[v]);
}

function decode128(runs, i0) {
  // runs: 막대부터 시작하는 너비 목록. i0에서 시작 패턴을 찾음
  const match = (i, n) => {
    const seg = runs.slice(i, i + n);
    if (seg.length < n) return null;
    const total = seg.reduce((a, b) => a + b, 0);
    const mods = n === 7 ? 13 : 11;
    let best = -1, bestErr = 1e9;
    const cands = n === 7 ? [106] : null;
    for (let v = 0; v < (cands ? 1 : 106); v++) {
      const vv = cands ? cands[0] : v;
      const p = C128[vv];
      let err = 0;
      for (let k = 0; k < n; k++) err += Math.abs(seg[k] * mods / total - p[k]);
      if (err < bestErr) { bestErr = err; best = vv; }
    }
    return bestErr < (n === 7 ? 3.0 : 2.6) ? { v: best, err: bestErr } : null;
  };
  const st = match(i0, 6);
  if (!st || st.v < 103 || st.v > 105) return null;
  // 시작 패턴 앞에 조용한 여백(넓은 빈칸)이 있어야 해요
  const unit = runs.slice(i0, i0 + 6).reduce((a, b) => a + b, 0) / 11;
  if (i0 > 0 && runs[i0 - 1] < unit * 4) return null;
  const vals = [st.v];
  let i = i0 + 6;
  while (i + 6 <= runs.length) {
    const stop = match(i, 7);
    if (stop && vals.length >= 3) {
      const m = match(i, 6);
      if (!m || m.v === 106 || stop.err < m.err) { vals.push(106); break; }
    }
    const m = match(i, 6);
    if (!m || m.v > 102) return null;
    vals.push(m.v);
    i += 6;
  }
  if (vals[vals.length - 1] !== 106 || vals.length < 4) return null;
  const data = vals.slice(1, -2), check = vals[vals.length - 2];
  let sum = vals[0];
  data.forEach((v, k) => { sum += v * (k + 1); });
  if (sum % 103 !== check) return null;
  let set = vals[0] === 103 ? 'A' : vals[0] === 104 ? 'B' : 'C';
  let out = '';
  for (const v of data) {
    if (set === 'C') {
      if (v < 100) out += String(v).padStart(2, '0');
      else if (v === 100) set = 'B'; else if (v === 101) set = 'A';
    } else {
      if (v === 99) set = 'C';
      else if (v === 100 && set === 'A') set = 'B';
      else if (v === 101 && set === 'B') set = 'A';
      else if (v < 96) out += set === 'A' ? String.fromCharCode(v < 64 ? v + 32 : v - 64) : String.fromCharCode(v + 32);
    }
  }
  return out ? { text: out, format: 'code_128' } : null;
}

// ───────── Code 39 ─────────
const C39_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. *';
const C39 = ['nnnwwnwnn', 'wnnwnnnnw', 'nnwwnnnnw', 'wnwwnnnnn', 'nnnwwnnnw', 'wnnwwnnnn', 'nnwwwnnnn', 'nnnwnnwnw', 'wnnwnnwnn', 'nnwwnnwnn',
  'wnnnnwnnw', 'nnwnnwnnw', 'wnwnnwnnn', 'nnnnwwnnw', 'wnnnwwnnn', 'nnwnwwnnn', 'nnnnnwwnw', 'wnnnnwwnn', 'nnwnnwwnn', 'nnnnwwwnn',
  'wnnnnnnww', 'nnwnnnnww', 'wnwnnnnwn', 'nnnnwnnww', 'wnnnwnnwn', 'nnwnwnnwn', 'nnnnnnwww', 'wnnnnnwwn', 'nnwnnnwwn', 'nnnnwnwwn',
  'wwnnnnnnw', 'nwwnnnnnw', 'wwwnnnnnn', 'nwnnwnnnw', 'wwnnwnnnn', 'nwwnwnnnn', 'nwnnnnwnw', 'wwnnnnwnn', 'nwwnnnwnn', 'nwnnwnwnn'];
const C39_MAP = new Map(C39.map((p, i) => [p, C39_CHARS[i]]));

export function encode39(text) {
  const s = `*${String(text).toUpperCase()}*`;
  const out = [];
  for (const [k, ch] of [...s].entries()) {
    const p = C39[C39_CHARS.indexOf(ch)];
    if (!p) throw new Error(`Code 39로 쓸 수 없는 글자: ${ch}`);
    out.push(...[...p].map((x) => (x === 'w' ? 3 : 1)));
    if (k < s.length - 1) out.push(1); // 글자 사이 빈칸
  }
  return out;
}

function c39char(seg) {
  if (seg.length < 9) return null;
  const sorted = [...seg].sort((a, b) => b - a);
  const narrowMax = sorted[3], wideMin = sorted[2];
  if (wideMin < narrowMax * 1.5) return null; // 넓은 것 3개가 확실히 넓어야
  return C39_MAP.get(seg.map((x) => (x >= wideMin ? 'w' : 'n')).join('')) || null;
}
function decode39(runs, i0) {
  if (c39char(runs.slice(i0, i0 + 9)) !== '*') return null;
  const narrow = Math.min(...runs.slice(i0, i0 + 9));
  if (i0 > 0 && runs[i0 - 1] < narrow * 6) return null;
  let i = i0 + 10, out = '';
  while (i + 9 <= runs.length) {
    const ch = c39char(runs.slice(i, i + 9));
    if (!ch) return null;
    if (ch === '*') return out.length ? { text: out, format: 'code_39' } : null;
    out += ch;
    i += 10;
  }
  return null;
}

// ───────── ITF (Interleaved 2 of 5) ─────────
const ITF = ['nnwwn', 'wnnnw', 'nwnnw', 'wwnnn', 'nnwnw', 'wnwnn', 'nwwnn', 'nnnww', 'wnnwn', 'nwnwn'];
export function encodeITF(digits) {
  const s = String(digits);
  if (!/^\d+$/.test(s) || s.length % 2) throw new Error('ITF는 짝수 자리 숫자만');
  const out = [1, 1, 1, 1];
  for (let i = 0; i < s.length; i += 2) {
    const a = ITF[+s[i]], b = ITF[+s[i + 1]];
    for (let k = 0; k < 5; k++) out.push(a[k] === 'w' ? 3 : 1, b[k] === 'w' ? 3 : 1);
  }
  out.push(3, 1, 1);
  return out;
}
function itfDigit(ws, thr) { return ITF.indexOf(ws.map((x) => (x > thr ? 'w' : 'n')).join('')); }
function decodeITF(runs, i0) {
  const st = runs.slice(i0, i0 + 4);
  if (st.length < 4) return null;
  const n = st.reduce((a, b) => a + b, 0) / 4;
  if (st.some((x) => x > n * 1.6 || x < n * 0.5)) return null;
  if (i0 > 0 && runs[i0 - 1] < n * 6) return null;
  const thr = n * 2;
  let i = i0 + 4, out = '';
  while (i + 10 <= runs.length) {
    // 끝 패턴: 넓은 막대, 좁은 빈칸, 좁은 막대 (그 뒤 여백)
    const end = runs.slice(i, i + 3);
    if (end.length === 3 && end[0] > thr && end[1] < thr && end[2] < thr && (i + 3 >= runs.length || runs[i + 3] > n * 6)) break;
    const seg = runs.slice(i, i + 10);
    const a = itfDigit([seg[0], seg[2], seg[4], seg[6], seg[8]], thr), b = itfDigit([seg[1], seg[3], seg[5], seg[7], seg[9]], thr);
    if (a < 0 || b < 0) return null;
    out += `${a}${b}`;
    i += 10;
  }
  const end = runs.slice(i, i + 3);
  if (!(end.length === 3 && end[0] > thr && end[1] < thr && end[2] < thr)) return null;
  return out.length >= 4 ? { text: out, format: 'itf' } : null;
}

// ───────── 한 줄 읽기 ─────────
/** 밝기 값 한 줄(0~255) → 막대·빈칸 너비 목록 (첫 값은 막대) */
export function runsOf(line) {
  const n = line.length;
  if (n < 20) return [];
  // 주변 밝기 평균으로 흑백을 나눠요 (조명이 고르지 않아도)
  const win = Math.max(8, Math.round(n / 12));
  const pre = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + line[i];
  let lo = 255, hi = 0;
  for (const v of line) { if (v < lo) lo = v; if (v > hi) hi = v; }
  if (hi - lo < 40) return [];
  const bits = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - win), b = Math.min(n, i + win);
    const mean = (pre[b] - pre[a]) / (b - a);
    const t = Math.min(mean, (lo + hi) / 2 + (hi - lo) * 0.15) - 2;
    bits[i] = line[i] < t ? 1 : 0; // 1 = 검정
  }
  const runs = [];
  let i = 0;
  while (i < n && !bits[i]) i++;
  runs.push(i); // 맨 앞 여백(흰색) — 아래에서 따로 써요
  while (i < n) {
    const c = bits[i];
    let j = i;
    while (j < n && bits[j] === c) j++;
    runs.push(j - i);
    i = j;
  }
  return runs; // [앞 여백, 막대, 빈칸, 막대, …]
}

/** 너비 목록에서 바코드 찾기 (정방향 — 거꾸로는 줄을 뒤집어 다시 불러요) */
export function decodeRuns(raw) {
  for (const runs0 of [raw]) {
    // runs0[0]은 앞 여백, 그 뒤는 막대부터 번갈아
    const runs = runs0.slice(1);
    for (let i = 0; i < runs.length - 8; i += 2) {
      const lead = i === 0 ? runs0[0] + 1000 : runs[i - 1];
      const r = [lead, ...runs.slice(i)];
      const found = decode128(r, 1) || decode39(r, 1) || decodeITF(r, 1);
      if (found) return found;
    }
  }
  return null;
}

/** 이미지(ImageData)에서 가로줄·세로줄 여러 개를 읽어요 */
export function decodeImageData(img) {
  const { width: w, height: h, data } = img;
  const lum = (x, y) => { const k = (y * w + x) * 4; return (data[k] * 299 + data[k + 1] * 587 + data[k + 2] * 114) / 1000; };
  const lines = [];
  for (const f of [0.5, 0.45, 0.55, 0.4, 0.6, 0.35, 0.65, 0.3, 0.7]) {
    const y = Math.round(h * f), row = new Float64Array(w);
    for (let x = 0; x < w; x++) row[x] = lum(x, y);
    lines.push(row);
  }
  for (const f of [0.5, 0.42, 0.58]) { // 휴대폰을 세로로 돌려 찍었을 때
    const x = Math.round(w * f), col = new Float64Array(h);
    for (let y = 0; y < h; y++) col[y] = lum(x, y);
    lines.push(col);
  }
  const seen = new Map();
  for (const line of lines) {
    const r = decodeRuns(runsOf(line)) || decodeRuns(runsOf(Float64Array.from(line).reverse()));
    if (r) {
      const k = `${r.format}:${r.text}`;
      seen.set(k, (seen.get(k) || 0) + 1);
      if (seen.get(k) >= 2) return r; // 두 줄에서 같은 값이 나오면 확실
    }
  }
  // 한 줄에서만 읽혔으면 약한 결과로 돌려줘요 (화면에서 연속 두 번 같아야 인정)
  const best = [...seen.entries()].sort((a, b) => b[1] - a[1])[0];
  if (best) { const [format, text] = best[0].split(/:(.*)/s); return { text, format, weak: true }; }
  return null;
}

/** 캔버스에 바코드 그리기 (테스트 학생증 인쇄·화면 표시용) */
export function drawBarcode(canvas, widths, { module = 3, height = 120, quiet = 12, label = '' } = {}) {
  const total = widths.reduce((a, b) => a + b, 0) + quiet * 2;
  canvas.width = total * module;
  canvas.height = height + (label ? 28 : 0);
  const g = canvas.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#000';
  let x = quiet * module;
  widths.forEach((wd, i) => { if (i % 2 === 0) g.fillRect(x, 0, wd * module, height); x += wd * module; });
  if (label) { g.font = '20px monospace'; g.textAlign = 'center'; g.fillText(label, canvas.width / 2, height + 22); }
}
