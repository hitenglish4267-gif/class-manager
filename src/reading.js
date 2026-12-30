// 리딩 리포트: 원서 한 권을 끝낼 때마다 쓰는 한 장짜리 리포트 (A4 인쇄 + 학부모 링크 /rr/코드)

import { all, first, run, getSettings } from './db.js';
import { bad, HttpError, randomToken, kstNow } from './util.js';
import { SERIES, STEPS, PATH, lexileOf, nextBookOf, findBook } from './reading-books.js';
import { tidyText, allowWords, memoSentence } from './haeyo.js';
import { growthSettings } from './growth.js';

export const RATING_ROWS = [
  ['vocab', '단어 익히기'], ['read', '소리 내어 읽기'], ['understand', '내용 이해'], ['write', '문장 쓰기'], ['attitude', '숙제 · 수업 태도'],
];
export const RATING_LEVELS = ['보통', '잘함', '매우 잘함'];
export const HOME_TIPS = ['하루 5분, 읽은 책을 소리 내어 다시 읽기', '외운 단어로 짧은 문장 하나 말해 보기', '틀려도 끝까지 들어 주고 칭찬하기'];

const TXT = (v, n) => String(v ?? '').trim().slice(0, n);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function clean(body) {
  const d = body && typeof body === 'object' ? body : {};
  const ratings = {};
  for (const [k] of RATING_ROWS) { const v = Number(d.ratings && d.ratings[k]); if ([1, 2, 3].includes(v)) ratings[k] = v; }
  const series = SERIES.some((s) => s.id === d.series) ? d.series : '';
  const step = Number(d.step);
  return {
    series, book: TXT(d.book, 80), lexile: TXT(d.lexile, 30), step: step >= 1 && step <= 5 ? step : (series ? SERIES.find((s) => s.id === series).step : 0),
    from: /^\d{4}-\d{2}-\d{2}$/.test(String(d.from || '')) ? d.from : '', to: /^\d{4}-\d{2}-\d{2}$/.test(String(d.to || '')) ? d.to : '',
    words: TXT(d.words, 200), grammar: TXT(d.grammar, 200), writing: TXT(d.writing, 200), ratings,
    htag: ['사실', '상상', '적용', '종합', '생각'].includes(d.htag) ? d.htag : '', hq: TXT(d.hq, 200), ha: TXT(d.ha, 300), comment: TXT(d.comment, 500), next_book: TXT(d.next_book, 80), goal: TXT(d.goal, 120),
  };
}

// ───────── 앱 화면용 ─────────
export function readingBooks() {
  return { series: SERIES, steps: STEPS, ratingRows: RATING_ROWS, levels: RATING_LEVELS };
}
export async function readingList(env, studentId) {
  const rows = await all(env, 'SELECT id, token, data, created_at, updated_at, viewed_at FROM reading_reports WHERE student_id = ? ORDER BY id DESC LIMIT 50', Number(studentId));
  return rows.map((r) => ({ ...r, data: JSON.parse(r.data || '{}') }));
}
export async function readingSave(env, me, body) {
  const sid = Number(body.student_id);
  const now = kstNow().stamp;
  if (body.delete) { await run(env, 'DELETE FROM reading_reports WHERE id = ? AND student_id = ?', Number(body.id), sid); return { ok: true }; }
  const d = clean(body.data);
  if (!d.book) throw bad('읽은 책을 골라 주세요');
  if (!d.lexile && d.series) d.lexile = lexileOf(d.series, d.book).text;
  if (!d.next_book && d.series) d.next_book = nextBookOf(d.series, d.book);
  if (body.id) {
    const r = await first(env, 'SELECT id, token FROM reading_reports WHERE id = ? AND student_id = ?', Number(body.id), sid);
    if (!r) throw bad('리포트를 찾을 수 없어요');
    await run(env, 'UPDATE reading_reports SET data = ?, teacher_id = ?, updated_at = ? WHERE id = ?', JSON.stringify(d), me.id || null, now, r.id);
    return { ok: true, id: r.id, token: r.token, data: d };
  }
  const token = randomToken(20).replace(/[^A-Za-z0-9]/g, '').slice(0, 20) || String(Date.now());
  const res = await run(env, 'INSERT INTO reading_reports (token, student_id, data, teacher_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', token, sid, JSON.stringify(d), me.id || null, now, now);
  return { ok: true, id: res.meta && res.meta.last_row_id, token, data: d };
}

// ───────── 선생님 한마디 AI로 쓰기 ─────────
const COMMENT_RULES = `당신은 초등 영어학원 선생님입니다. 원서 한 권을 끝낸 아이에 대해 학부모님께 드리는 "선생님 한마디"를 씁니다.
규칙:
- 2~3문장, 모두 "~해요/~했어요" 말투. 존댓말.
- 아이 이름은 성을 빼고 한 번만 씁니다. (예: 민혁이는)
- 첫 문장은 잘한 점(매우 잘함·잘함 항목, 책 내용·단어·질문에 대한 대답)을 구체적으로 칭찬합니다.
- "보통" 항목은 부족하다고 쓰지 말고 "~을 연습하고 있어요"처럼 지금 노력하는 모습으로 씁니다.
- 마지막에 다음 책에서 선생님이 어떻게 지도할지 한 문장. "도와줄게요"는 쓰지 말고 "꼼꼼히 지도하겠습니다"처럼 씁니다.
- "점점 잘할 거예요" 같은 근거 없는 약속, 가족 이야기, 한자, 이모지, 느낌표는 쓰지 않습니다.
- 책 제목과 핵심 단어 말고는 영어 단어를 섞지 않습니다.
- 다듬은 문장만 출력합니다.`;
const FALLBACK = ['@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/google/gemma-4-26b-a4b-it'];
const aiText = (r) => (typeof r === 'string' ? r : r?.response ?? r?.choices?.[0]?.message?.content ?? r?.result?.response);
export async function readingComment(env, name, body) {
  if (!env.AI) throw bad('Workers AI가 연결되지 않았어요');
  const d = clean(body.data);
  if (!d.book) throw bad('먼저 읽은 책을 골라 주세요');
  const rated = RATING_ROWS.map(([k, label]) => (d.ratings[k] ? `${label}: ${RATING_LEVELS[d.ratings[k] - 1]}` : '')).filter(Boolean);
  if (!rated.length && !d.ha && !d.comment) throw bad('학습 평가를 먼저 눌러 주세요');
  const memo = d.comment ? memoSentence(d.comment) : '';
  const facts = [`학생 이름: ${name}`, `읽은 책: ${d.book}`, d.words ? `핵심 단어: ${d.words}` : '', rated.length ? `학습 평가: ${rated.join(', ')}` : '',
    d.hq ? `하브루타 질문: ${d.hq}` : '', d.ha ? `아이의 대답: ${d.ha}` : '', d.next_book ? `다음 책: ${d.next_book}` : '', memo ? `선생님 메모: ${memo}` : ''].filter(Boolean).join('\n');
  const settings = await getSettings(env);
  const g = growthSettings(settings);
  let lastErr = null;
  for (const model of [g.model, ...FALLBACK.filter((m) => m !== g.model)].filter(Boolean)) {
    try {
      const r = await env.AI.run(model, { messages: [{ role: 'system', content: COMMENT_RULES }, { role: 'user', content: facts }], max_tokens: 600, temperature: 0.5 });
      let out = String(aiText(r) || '').replace(/<think>[\s\S]*?<\/think>/g, '').replace(/^["“']|["”']$/g, '').replace(/!+/g, '.').trim();
      out = tidyText(out, allowWords({ book: d.book, words: d.words, next: d.next_book }));
      if (out.length < 10) throw new Error('AI 답이 비어 있어요');
      return { text: out.slice(0, 500) };
    } catch (e) { lastErr = e; }
  }
  throw bad('AI가 지금 답을 못 했어요. 잠시 뒤 다시 눌러 주세요. ' + (lastErr ? lastErr.message : ''));
}

// ───────── 리포트 한 장 (HTML) ─────────
const md = (d) => (d ? `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일` : '');
// ───────── 그래프 (SVG) ─────────
const SHORT_LABEL = { vocab: '단어 익히기', read: '소리 내어 읽기', understand: '내용 이해', write: '문장 쓰기', attitude: '숙제·태도' };
function radarSvg(cur, prev) {
  const W = 300, H = 154, cx = 150, cy = 84, R = 48;
  const keys = RATING_ROWS.map(([k]) => k);
  const pt = (i, r) => { const a = (-90 + i * 72) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
  const poly = (vals) => keys.map((k, i) => pt(i, (R * Math.max(0, vals[k] || 0)) / 3).map((n) => n.toFixed(1)).join(',')).join(' ');
  let g = '';
  for (let lv = 1; lv <= 3; lv++) g += `<polygon points="${keys.map((_, i) => pt(i, (R * lv) / 3).map((n) => n.toFixed(1)).join(',')).join(' ')}" fill="${lv === 3 ? '#f5f8f5' : 'none'}" stroke="#d5dfd8" stroke-width="1"/>`;
  keys.forEach((_, i) => { const [x, y] = pt(i, R); g += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#d5dfd8"/>`; });
  const hasPrev = prev && keys.some((k) => prev[k]);
  if (hasPrev) g += `<polygon points="${poly(prev)}" fill="none" stroke="#c9a34a" stroke-width="1.6" stroke-dasharray="4 3"/>`;
  g += `<polygon points="${poly(cur)}" fill="rgba(31,90,60,.22)" stroke="#1f5a3c" stroke-width="2"/>`;
  keys.forEach((k, i) => { if (cur[k]) { const [x, y] = pt(i, (R * cur[k]) / 3); g += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.2" fill="#1f5a3c"/>`; } });
  keys.forEach((k, i) => {
    const [x, y] = pt(i, R + (i === 2 || i === 3 ? 8 : 17));
    const anchor = Math.abs(x - cx) < 8 ? 'middle' : x > cx ? 'start' : 'end';
    const lv = cur[k] ? RATING_LEVELS[cur[k] - 1] : '-';
    const dy = i === 0 ? -6 : (i === 2 || i === 3) ? 4 : 0;
    g += `<text x="${x.toFixed(1)}" y="${(y + dy).toFixed(1)}" text-anchor="${anchor}" font-size="11.5" font-weight="700" fill="#1d221f">${SHORT_LABEL[k]}</text>`
      + `<text x="${x.toFixed(1)}" y="${(y + dy + 13).toFixed(1)}" text-anchor="${anchor}" font-size="11" font-weight="700" fill="${cur[k] === 3 ? '#1f5a3c' : cur[k] === 2 ? '#3d7a55' : '#8a6a1f'}">${lv}</text>`;
  });
  const legend = `<g font-size="10" fill="#4a514c"><rect x="232" y="3" width="12" height="4" fill="#1f5a3c"/><text x="248" y="8">이번 책</text>${hasPrev ? '<line x1="232" y1="17" x2="246" y2="17" stroke="#c9a34a" stroke-width="1.6" stroke-dasharray="4 3"/><text x="248" y="20">지난 책</text>' : ''}</g>`;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="학습 평가 그래프">${g}${legend}</svg>`;
}
function lexNum(t) {
  const s = String(t || '');
  if (/^\s*BR/i.test(s)) return { v: 0, approx: false };
  const r = s.match(/(\d+)\s*~\s*(\d+)/);
  if (r) return { v: (Number(r[1]) + Number(r[2])) / 2, approx: true };
  const m = s.match(/(\d+)/);
  return m ? { v: Number(m[1]), approx: /약|시리즈/.test(s) } : null;
}
function lexSvg(hist) {
  const pts = hist.map((h) => ({ ...h, L: lexNum(h.lexile) })).filter((h) => h.L).slice(-8);
  const W = 300, H = 128, x0 = 34, x1 = 292, y0 = 14, y1 = 84;
  if (!pts.length) return '';
  const vals = pts.map((p) => p.L.v);
  const lo = Math.max(0, Math.floor((Math.min(...vals) - 60) / 100) * 100), hi = Math.ceil((Math.max(...vals) + 60) / 100) * 100;
  const Y = (v) => y1 - ((v - lo) / (hi - lo || 1)) * (y1 - y0);
  const X = (i) => (pts.length === 1 ? (x0 + x1) / 2 : x0 + 42 + (i * (x1 - x0 - 54)) / (pts.length - 1));
  let g = '';
  for (let v = lo; v <= hi; v += 100) g += `<line x1="${x0}" y1="${Y(v).toFixed(1)}" x2="${x1}" y2="${Y(v).toFixed(1)}" stroke="#e3e8e4"/><text x="${x0 - 5}" y="${(Y(v) + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#7a827d">${v === 0 ? 'BR' : v + 'L'}</text>`;
  g += `<polyline points="${pts.map((p, i) => `${X(i).toFixed(1)},${Y(p.L.v).toFixed(1)}`).join(' ')}" fill="none" stroke="#1f5a3c" stroke-width="2"/>`;
  pts.forEach((p, i) => {
    const last = i === pts.length - 1, x = X(i).toFixed(1), y = Y(p.L.v).toFixed(1);
    g += `<circle cx="${x}" cy="${y}" r="${last ? 4.6 : 3.4}" fill="${p.L.approx ? '#fff' : last ? '#1f5a3c' : '#5f8f6e'}" stroke="#1f5a3c" stroke-width="1.6"/>`;
    if (last || pts.length <= 5 || i % 2 === pts.length % 2) g += `<text x="${x}" y="${(Number(y) - 8).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="${last ? 800 : 600}" fill="${last ? '#1f5a3c' : '#4a514c'}">${p.L.v === 0 ? 'BR' : Math.round(p.L.v) + 'L'}</text>`;
    const name = esc(String(p.book || '').replace(/^(Biscuit|Froggy|Fly Guy|Mercy Watson|Winnie)\b[:,]?\s*/i, (m) => m).slice(0, 13));
    g += `<text transform="translate(${x},${y1 + 9}) rotate(-28)" text-anchor="end" font-size="8.6" fill="${last ? '#1f5a3c' : '#6b736e'}" font-weight="${last ? 700 : 400}">${name}${String(p.book || '').length > 13 ? '…' : ''}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="렉사일 성장 그래프">${g}</svg>`;
}

export function readingHtml(settings, s, d, opts = {}) {
  const blank = !!opts.blank;
  const step = blank ? 0 : Number(d.step) || 0;
  const v = (x) => (blank ? '' : esc(x));
  const box = (on) => `<span class="bx${on ? ' on' : ''}">${on ? '✓' : ''}</span>`;
  const academy = esc(settings.academy || '파머스영어');
  const line = (label, val) => `<div class="ln"><b>${label}</b><span>${val}</span></div>`;
  const ratingRows = RATING_ROWS.map(([k, label]) => `<tr><td>${label}</td>${[1, 2, 3].map((n) => `<td class="c">${box(!blank && d.ratings && d.ratings[k] === n)}</td>`).join('')}</tr>`).join('');
  const st = opts.stats || null;
  const curIdx = PATH.indexOf(d.series);
  const pathRows = PATH.map((id, i) => {
    const se = SERIES.find((x) => x.id === id);
    const done = !blank && st && st.seriesDone.has(id) && id !== d.series;
    const now = !blank && id === d.series;
    const next = !blank && curIdx >= 0 && i === curIdx + 1;
    const mark = now ? '<span class="pin">지금 여기</span>' : done ? '<span class="ok">✓</span>' : next ? '<span class="nx">다음 목표</span>' : '';
    const prog = now && st ? `<em>${se.books.length}권 중 ${st.inSeries}권째</em>` : '';
    return `<li class="${now ? 'now' : done ? 'done' : ''}"><i></i><b>${esc(se.short || se.name)}</b>${prog || `<span>STEP ${se.step} · ${esc(se.range)}</span>`}${mark}</li>`;
  }).join('');
  const badges = blank || !st ? '' : `<div class="badges"><span>원서 <b>${st.count}권</b> 완독</span><span>지금 <b>STEP ${step || '-'}</b> · ${esc(STEPS[(step || 1) - 1].name)}</span>${d.lexile ? `<span>이번 책 <b>${esc(String(d.lexile).replace(/\s*\(시리즈\)/, ''))}</b></span>` : ''}${d.words ? `<span>핵심 단어 <b>${d.words.split(/\s*,\s*/).filter(Boolean).length}개</b> 익힘</span>` : ''}</div>`;
  const comment = blank ? '' : esc(d.comment).replace(/\n/g, '<br>');
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${blank ? '리딩 리포트 양식' : `${esc(s.name)} 리딩 리포트 · ${esc(d.book)}`}</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/static/pretendard.min.css">
<style>
@page{size:A4;margin:0}
*{box-sizing:border-box}
body{margin:0;background:#eef1ee;font-family:Pretendard,'Noto Sans CJK KR','Noto Sans KR',-apple-system,sans-serif;color:#1d221f;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{width:210mm;min-height:297mm;margin:16px auto;background:#fff;padding:11mm 14mm 10mm;display:flex;flex-direction:column;box-shadow:0 2px 14px rgba(0,0,0,.08)}
.g{color:#1f5a3c}
.top{display:flex;align-items:flex-end;justify-content:space-between;border-bottom:2.2px solid #1f5a3c;padding-bottom:3mm}
.aca{font-size:12.5px;font-weight:700;color:#1f5a3c}
h1{margin:1mm 0 0;font-size:34px;letter-spacing:-.5px;font-weight:800}
.step{background:#1f5a3c;color:#fff;border-radius:9px;padding:6px 8px 6px 14px;display:flex;align-items:center;gap:10px;font-weight:800;font-size:15px}
.step i{font-style:normal;background:#fff;color:#1f5a3c;border-radius:6px;min-width:60px;height:30px;display:inline-flex;align-items:center;justify-content:center;font-size:17px}
.meta{display:grid;grid-template-columns:1fr 1fr;column-gap:8mm;margin-top:2.5mm}
.ln{display:flex;align-items:baseline;gap:10px;border-bottom:1px solid #d5dbd6;padding:1.9mm 0 1.3mm;font-size:13px;min-height:8mm}
.ln b{flex:none;width:19mm;font-weight:700}
.ln span{flex:1;color:#1a3a8a;font-size:14px}
.intro{font-size:12.5px;color:#3a403c;margin:2.5mm 0 0;line-height:1.5}
h2{font-size:15.5px;margin:3.2mm 0 .3mm;color:#1f5a3c;font-weight:800}
.two{display:grid;grid-template-columns:1fr 1fr;gap:7mm;margin-top:3mm}
.panel{background:#eef4ef;border-radius:10px;padding:3.5mm 4.5mm}
.panel h2{margin-top:0}
.path{list-style:none;margin:1.5mm 0 0;padding:0;position:relative}
.path:before{content:'';position:absolute;left:5px;top:9px;bottom:9px;width:2px;background:#bcd3c2}
.path li{position:relative;display:flex;align-items:center;gap:6px;font-size:12px;padding:.7mm 0 .7mm 18px;color:#4a514c}
.path li i{position:absolute;left:0;top:50%;margin-top:-6px;width:12px;height:12px;border-radius:50%;background:#fff;border:2px solid #9bb8a3}
.path li.done i{background:#9bb8a3}.path li.now i{background:#1f5a3c;border-color:#1f5a3c;box-shadow:0 0 0 3px #cfe3d5}
.path li b{color:#1d221f;font-weight:700;min-width:27mm}.path li.now b{color:#1f5a3c;font-weight:800}
.path li span,.path li em,.path li .pin,.path li .nx{white-space:nowrap}.path li span{font-size:10.8px}.path li em{font-style:normal;font-size:11px;color:#1a3a8a;font-weight:700}
.path li .pin,.path li .nx,.path li .ok{margin-left:auto;font-size:10.5px;font-weight:800;border-radius:5px;padding:1px 6px}
.path li .pin{background:#1f5a3c;color:#fff}.path li .nx{background:#fff3d6;color:#8a5a00}.path li .ok{color:#1f5a3c;font-size:13px}
.chart{border:1px solid #dfe6e1;border-radius:10px;padding:2.5mm 3.5mm 1mm}.chart h2{margin:0 0 1mm}.chart .tag,.hv .tag{font-size:11px;color:#4a514c;font-weight:500;margin-left:6px}h2.sm{font-size:13.5px;margin-top:2mm}
.badges{display:flex;flex-wrap:wrap;gap:6px;margin:3mm 0 0}
.badges span{background:#eef4ef;color:#1f5a3c;border-radius:999px;padding:4px 12px;font-size:12.5px;font-weight:600}
.badges span:nth-child(2n){background:#fff3d6;color:#7a5200}.badges b{font-weight:800}
.steps{list-style:none;margin:1.5mm 0 0;padding:0}
.steps li{display:flex;align-items:center;gap:7px;font-size:12.5px;padding:1mm 0}
.steps li b{font-weight:800;width:8mm}.steps li span{color:#3a403c}
.lex{display:flex;justify-content:space-between;align-items:baseline;border-top:1px solid #c9d6cc;margin-top:2mm;padding-top:2.2mm;font-size:13px}
.lex span{color:#1a3a8a;font-size:14px;font-weight:600}
.bx{width:16px;height:16px;border:1.4px solid #5d6b62;border-radius:4px;display:inline-flex;align-items:center;justify-content:center;font-size:12px;color:#1a3a8a;font-weight:800;flex:none}
table{width:100%;border-collapse:collapse;font-size:12.5px}
th{text-align:center;font-weight:600;color:#3a403c;padding:0 0 1.6mm;border-bottom:2px solid #1f5a3c;font-size:12px}
th:first-child{text-align:left;font-size:15.5px;color:#1f5a3c;font-weight:800}
td{padding:1.6mm 0;border-bottom:1px solid #d5dbd6}
td.c{text-align:center;width:15mm}
.hv{border:1.4px dashed #8fb39a;border-radius:10px;padding:2.2mm 4.5mm 1.2mm;margin-top:3.5mm}
.hv h2{margin:0}
.qt{font-size:11px;font-weight:700;color:#1f5a3c;background:#e3efe6;border-radius:5px;padding:1px 6px;margin-right:2px;vertical-align:2px}.hv .tag{font-size:11px;color:#4a514c;font-weight:500;margin-left:6px}
.wl{border-bottom:1px solid #d5dbd6;min-height:8mm;padding:1.7mm 0 .8mm;color:#1a3a8a;font-size:14px;line-height:1.55}
.cm .wl{min-height:8.5mm}
.home ul{margin:1mm 0 0;padding-left:5mm;font-size:12.8px;line-height:1.8}
.gap{flex:1;min-height:4mm}.sign{border:1.4px solid #1f5a3c;border-radius:10px;padding:3mm 5mm 2.5mm}
.sign .row{display:flex;align-items:flex-end;gap:5mm;font-size:13px;font-weight:700}
.sign .row u{flex:1;border-bottom:1px solid #b9c2bc;height:7mm;text-decoration:none}
.sign .row u.s{flex:none;width:38mm}
.sign p{margin:2mm 0 0;font-size:11.5px;color:#3a403c}
.tools{max-width:210mm;margin:12px auto 0;display:flex;gap:8px;justify-content:flex-end;padding:0 8px}
.tools button{font:inherit;border:0;background:#1f5a3c;color:#fff;border-radius:10px;padding:9px 16px;font-size:14px;cursor:pointer}
body:not(.blank) .page{padding-top:9mm;padding-bottom:8.5mm}body:not(.blank) .two{margin-top:2.2mm}body:not(.blank) .gap{min-height:2mm}body:not(.blank) .wl{min-height:7.2mm}body:not(.blank) h2{margin-top:2.6mm}body.blank .ln{min-height:8.1mm}body.blank .wl{min-height:8.4mm}body.blank .gap{min-height:1.5mm}body.blank .hv .wl{min-height:9mm}
@media print{body{background:#fff}.page{margin:0;box-shadow:none;width:210mm;min-height:296.5mm}body.blank .page{height:296.5mm;overflow:hidden}.tools{display:none}}
@media screen and (max-width:820px){.page{width:auto;min-height:auto;margin:8px;padding:18px 16px}.two,.meta{grid-template-columns:1fr;gap:4mm}h1{font-size:28px}}
</style></head><body${blank ? ' class="blank"' : ''}>
${opts.tools ? '<div class="tools"><button onclick="print()">인쇄하기</button></div>' : ''}
<div class="page">
  <div class="top"><div><div class="aca">${academy}</div><h1>리딩 리포트</h1></div><div class="step">STEP <i>${step || ''}</i></div></div>
  <div class="meta">${line('이름', v(s.name))}${line('반', v(s.class_name))}${line('학습 기간', blank ? '' : esc([md(d.from), md(d.to)].filter(Boolean).join(' ~ ')))}${line('작성일', blank ? '' : esc(md(opts.date || '')))}</div>
  ${badges}
  <div class="intro"${blank ? '' : ' hidden'}>원서 한 권을 끝낼 때마다 읽은 책과 자란 점을 정리해 보내드립니다. 집에서도 많이 칭찬해 주세요.</div>
  <h2>이번에 배운 내용</h2>
  ${line('읽은 책', v(d.book))}${line('핵심 단어', v(d.words))}${blank || d.grammar ? line('문장 · 문법', v(d.grammar)) : ''}${line('쓰기 활동', v(d.writing))}
  ${blank ? '' : `<div class="two">
    <div class="panel"><h2>리딩 성장 경로</h2><ul class="path">${pathRows}</ul></div>
    <div class="chart"><h2>학습 평가</h2>${radarSvg(d.ratings || {}, st && st.prevRatings)}</div>
  </div>
  <div class="two">
    <div class="chart"><h2>렉사일 성장 그래프<span class="tag">읽은 책 순서</span></h2>${st && st.hist && st.hist.length ? lexSvg(st.hist) : lexSvg([{ book: d.book, lexile: d.lexile }])}</div>
    <div><h2>다음 단계</h2>${line('다음 책', v(d.next_book))}${line('목표', v(d.goal))}<div class="home"><h2 class="sm">집에서 이렇게 도와주세요</h2><ul>${HOME_TIPS.map((t) => `<li>${t}</li>`).join('')}</ul></div></div>
  </div>`}
  ${blank ? `<div class="two">
    <div class="panel"><h2>리딩 성장 경로</h2><ul class="path">${pathRows}</ul><div class="lex"><b>이번 책 렉사일</b><span>${v(d.lexile)}${blank ? 'L' : ''}</span></div></div>
    <div><table><thead><tr><th>학습 평가</th>${RATING_LEVELS.map((l) => `<th>${l}</th>`).join('')}</tr></thead><tbody>${ratingRows}</tbody></table></div>
  </div>` : ''}
  <div class="hv"><h2>이번 책에서 나눈 하브루타 질문<span class="tag">질문으로 생각을 여는 리딩</span></h2>
    <div class="wl"><b class="g">Q.</b> ${!blank && d.htag ? `<span class="qt">${esc(d.htag)}</span> ` : ''}${v(d.hq)}</div><div class="wl"><b class="g">A.</b> ${v(d.ha)}</div></div>
  <h2>선생님 한마디</h2>
  <div class="cm">${blank ? '<div class="wl"></div><div class="wl"></div><div class="wl"></div>' : `<div class="wl">${comment}</div>`}</div>
  ${blank ? `<div class="two">
    <div><h2>다음 단계</h2>${line('다음 책', v(d.next_book))}${line('목표', v(d.goal))}</div>
    <div class="home"><h2>집에서 이렇게 도와주세요</h2><ul>${HOME_TIPS.map((t) => `<li>${t}</li>`).join('')}</ul></div>
  </div>` : ''}
  <div class="gap"></div><div class="sign"><div class="row">부모님 한마디 <u></u> 사인 <u class="s"></u></div><p>읽어 보신 뒤 사인하시고, 사진을 찍어 학원으로 보내주세요.</p></div>
</div></body></html>`;
}

// ───────── 학부모 링크 /rr/코드 (선생님은 로그인돼 있으면 바로, 학부모는 휴대폰 뒷자리 4자리) ─────────
async function sha(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}
function cookieOf(request, name) {
  const m = (request.headers.get('cookie') || '').match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? m[1] : null;
}
function small(title, inner, status = 200) {
  return new Response(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title>
<style>body{margin:0;background:#eef1ee;font-family:Pretendard,-apple-system,system-ui,sans-serif;color:#1d221f}.box{max-width:380px;margin:12vh auto;background:#fff;border-radius:18px;padding:26px 22px;text-align:center}
input{font:inherit;font-size:22px;letter-spacing:.4em;text-align:center;width:160px;padding:10px;border:1px solid #c9d6cc;border-radius:12px;margin:14px 0}button{font:inherit;background:#1f5a3c;color:#fff;border:0;border-radius:12px;padding:11px 22px;font-size:15px}.err{color:#b4532a;font-size:14px}p{color:#4a514c;font-size:14px}</style></head>
<body><div class="box">${inner}</div></body></html>`, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
}
export async function readingPage(env, request, token, me) {
  const r = await first(env, `SELECT r.*, s.name, s.phone, c.name AS class_name FROM reading_reports r LEFT JOIN students s ON s.id = r.student_id LEFT JOIN classes c ON c.id = s.class_id WHERE r.token = ?`, token);
  if (!r) return small('리딩 리포트', '<h2>리포트를 찾을 수 없어요</h2><p>링크를 다시 확인해 주세요.</p>', 404);
  const settings = await getSettings(env);
  const d = JSON.parse(r.data || '{}');
  const past = await all(env, 'SELECT data FROM reading_reports WHERE student_id = ? AND id <= ? ORDER BY id', r.student_id, r.id);
  const pd = past.map((x) => { try { return JSON.parse(x.data || '{}'); } catch { return {}; } });
  const stats = { count: pd.length, seriesDone: new Set(pd.map((x) => x.series).filter(Boolean)), inSeries: pd.filter((x) => x.series === d.series).length,
    hist: pd.map((x) => ({ book: x.book, lexile: x.lexile })), prevRatings: pd.length > 1 ? pd[pd.length - 2].ratings : null };
  const html = () => new Response(readingHtml(settings, r, d, { tools: true, stats, date: String(r.created_at || '').slice(0, 10) }), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
  if (me) return html();
  const last4 = String(r.phone || '').replace(/\D/g, '').slice(-4);
  if (!last4) return html();
  const cname = `rr_${token.slice(0, 10)}`;
  const want = await sha(`rr|${token}|${last4}|${env.TOKEN_ENC_KEY || 'cm'}`);
  const form = (err) => small('리딩 리포트', `<h2>${esc(settings.academy || '')} 리딩 리포트</h2><p>학부모님 휴대폰 번호 <b>뒷자리 4자리</b>를 입력해 주세요.</p>
    <form method="post"><input name="pin" inputmode="numeric" maxlength="4" autocomplete="off" autofocus><br>${err ? `<div class="err">${esc(err)}</div>` : ''}<button>리포트 보기</button></form>`);
  if (request.method === 'POST') {
    const f = await request.formData().catch(() => null);
    const pin = String(f && f.get('pin') || '').replace(/\D/g, '');
    if ((r.fails || 0) >= 10 && Date.now() - (r.fail_at || 0) < 3600e3) return small('리딩 리포트', '<h2>잠시 뒤 다시 시도해 주세요</h2><p>여러 번 틀려서 1시간 동안 잠겼어요.</p>', 429);
    if (pin !== last4) { await run(env, 'UPDATE reading_reports SET fails = COALESCE(fails, 0) + 1, fail_at = ? WHERE id = ?', Date.now(), r.id); return form('번호가 맞지 않아요. 다시 입력해 주세요.'); }
    await run(env, 'UPDATE reading_reports SET fails = 0 WHERE id = ?', r.id);
    return new Response(null, { status: 303, headers: { Location: `/rr/${token}`, 'Set-Cookie': `${cname}=${want}; Path=/rr/; Max-Age=${60 * 60 * 24 * 60}; HttpOnly; Secure; SameSite=Lax` } });
  }
  if (cookieOf(request, cname) !== want) return form('');
  if (!r.viewed_at) await run(env, 'UPDATE reading_reports SET viewed_at = ? WHERE id = ?', kstNow().stamp, r.id);
  return html();
}
/** 빈 양식 (종이 인쇄용) — 로그인한 선생님만 */
export async function readingBlank(env, me) {
  if (!me) throw new HttpError(401, '다시 로그인해 주세요');
  const settings = await getSettings(env);
  return new Response(readingHtml(settings, {}, {}, { blank: true, tools: true }), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}
export { findBook };
