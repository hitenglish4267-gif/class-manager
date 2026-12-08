// 학습 평가: 오늘 수업한 항목을 고르고 → 학생마다 8가지 버튼을 눌러요 (자동 저장)
// 누르지 않은 항목은 주간 리포트에서 빠져요.

import { h, api, icon, toast, outbox, saveLabel, kstToday, addDays, sheet } from './core.js';
import { S, setDate } from './state.js';
import { openWorks } from './works.js';

let root;
let D = null;      // 서버에서 받은 이 반의 하루치
let classId = Number(sessionStorage.getItem('cm_eval_class') || 0);
let classes = [];

export async function renderEvals(main) {
  root = main;
  const dateInput = h('input', { type: 'date', value: S.date, onchange: () => changeDate(dateInput.value) });
  const classSel = h('select', { class: 'input', style: { width: 'auto', minWidth: '160px' }, onchange: async () => {
    await outbox.flushAll(); classId = Number(classSel.value); sessionStorage.setItem('cm_eval_class', classId); load();
  } });
  const toolbar = h('div', { class: 'toolbar' },
    h('div', { class: 'datebar' },
      h('button', { class: 'icon-btn', 'aria-label': '전날', onclick: () => changeDate(addDays(S.date, -1)) }, icon('left')),
      dateInput,
      h('button', { class: 'icon-btn', 'aria-label': '다음날', onclick: () => changeDate(addDays(S.date, 1)) }, icon('right'))),
    S.date !== kstToday() ? h('button', { class: 'btn small', onclick: () => changeDate(kstToday()) }, '오늘로') : null,
    classSel);
  const body = h('div', { id: 'ev-body' }, h('div', { class: 'empty' }, '불러오는 중…'));
  main.replaceChildren(toolbar, body);
  try {
    const t = await api(`/api/today?date=${S.date}&all=1`);
    classes = t.classes;
  } catch (e) { body.replaceChildren(h('div', { class: 'note bad' }, e.message)); return; }
  if (!classes.length) { body.replaceChildren(h('div', { class: 'card empty' }, '담당 반이 없어요.')); return; }
  const todays = classes.filter((c) => String(c.days || '').split(',').includes(String(new Date(S.date + 'T00:00:00Z').getUTCDay())));
  if (!classes.some((c) => c.id === classId)) classId = (todays[0] || classes[0]).id;
  classSel.replaceChildren(...classes.map((c) => h('option', { value: c.id, selected: c.id === classId }, `${c.name}${c.time ? ` · ${c.time}` : ''}${todays.includes(c) ? '' : ' (다른 요일)'}`)));
  const off = outbox.on((key) => paintSave(key));
  S.stopPoll = () => off();
  load();
}

async function changeDate(d) { await outbox.flushAll(); setDate(d); renderEvals(root); }

async function load() {
  const body = document.getElementById('ev-body');
  body.replaceChildren(h('div', { class: 'empty' }, '불러오는 중…'));
  try { D = await api(`/api/evals?date=${S.date}&class_id=${classId}`); }
  catch (e) { body.replaceChildren(h('div', { class: 'note bad' }, e.message)); return; }
  // 아직 저장 안 된 입력이 있으면 그걸 먼저 보여 주기
  for (const s of D.students) {
    const e = outbox.get(`ev:${S.date}:${s.id}`); if (e) D.evals[s.id] = e.body.marks;
    const n = outbox.get(`dn:${S.date}:${s.id}`); if (n) D.notes[s.id] = n.body.fields;
  }
  const pend = outbox.get(`evi:${S.date}:${classId}`);
  if (pend) D.selected = pend.body.items;
  if (D.pamus) {
    for (const s of D.students) { const p = outbox.get(`pm:${S.date}:${s.id}`); if (p) D.pamus.grades[s.id] = p.body.grades; }
    const pa = outbox.get(`pma:${S.date}:${classId}`); if (pa) D.pamus.selected = pa.body.areas;
  }
  draw();
}

const active = (s) => !s.reason && s.att !== '결석';
function selectedItems() {
  const ids = D.selected || [];
  return D.items.filter((i) => ids.includes(i.id));
}

let mode = localStorage.getItem('cm_eval_mode') || 'pamus';
function modeBar() {
  const b = (v, l) => h('button', { 'aria-pressed': String(mode === v), onclick: () => { mode = v; localStorage.setItem('cm_eval_mode', v); draw(); } }, l);
  return h('div', { class: 'row', style: { marginBottom: '8px' } }, h('div', { class: 'seg' }, b('pamus', 'PAMUS 평가 (A~D)'), b('old', '이전 평가 방식')));
}
function draw() {
  const body = document.getElementById('ev-body');
  if (mode === 'pamus' && D.pamus) body.replaceChildren(modeBar(), trackCard(), areaPicker(), ...D.students.map(pamusCard));
  else body.replaceChildren(D.pamus ? modeBar() : '', itemPicker(), bulkCard(), ...D.students.map(studentCard));
}

// ───────── PAMUS 평가 ─────────
const GRADE_CLS = { A: 'pa', B: 'pb', C: 'pc', D: 'pd', '좋음': 'pa', '보통': 'pb', '관리 필요': 'pc' };
function trackCard() {
  const P = D.pamus;
  const sel = h('select', { class: 'input', style: { width: 'auto' }, onchange: async () => {
    try { await api('/api/pamus/track', { class_id: classId, track: sel.value }); toast('평가 영역을 바꿨어요'); load(); } catch (e) { toast(e.message, true); }
  } }, P.tracks.map(([k, l]) => h('option', { value: k, selected: k === P.track }, l)));
  const age = h('select', { class: 'input', style: { width: 'auto' }, onchange: async () => {
    try { await api('/api/pamus/track', { class_id: classId, age: age.value }); P.age = age.value; toast('학년을 바꿨어요. 다음에 만드는 리포트부터 가정 부탁 문장이 학년에 맞게 나와요'); } catch (e) { toast(e.message, true); }
  } }, P.ages.map(([k, l]) => h('option', { value: k, selected: k === P.age }, l)));
  return h('section', { class: 'card card-pad' }, h('div', { class: 'row' }, h('b', null, `${D.class.name} 평가 영역`), sel, age),
    h('div', { class: 'tiny muted mt-s' }, '반에 맞게 한 번만 골라 두면 그 반 영역과 관찰 칩만 나와요. 학년을 고르면 리포트의 "가정에서 도와주실 일"이 그 나이에 맞는 말투로 바뀌어요 (고학년·중등은 어린아이용 부탁 없이).'));
}
function areaPicker() {
  const P = D.pamus;
  const sel = new Set(P.selected || []);
  const save = () => { P.selected = [...sel]; outbox.put(`pma:${S.date}:${classId}`, '/api/pamus/areas', { date: S.date, class_id: classId, areas: P.selected }, 600); draw(); };
  const groups = new Map();
  for (const a of P.areas.filter((x) => !x.attitude)) { if (!groups.has(a.domain)) groups.set(a.domain, []); groups.get(a.domain).push(a); }
  return h('section', { class: 'card card-pad' },
    h('div', { class: 'row' }, h('h3', null, '오늘 평가할 영역'), h('span', { class: 'small muted' }, `${sel.size}개`), h('span', { class: 'grow' }),
      P.suggested && P.suggested.length && !sel.size ? h('button', { class: 'btn small', onclick: () => { for (const k of P.suggested) sel.add(k); save(); } }, '지난 수업과 같게') : null,
      sel.size ? h('button', { class: 'btn small ghost', onclick: () => { sel.clear(); save(); } }, '모두 해제') : null),
    h('div', { class: 'tiny muted mt-s' }, '오늘 본 영역만 고르세요. 학생마다 A·B·C·D를 누르면 관찰 칩이 떠요. 누르지 않은 영역은 리포트에 나오지 않아요.'),
    ...[...groups].map(([dom, list]) => h('div', { class: 'mt-s' }, h('div', { class: 'small', style: { fontWeight: 650 } }, dom),
      h('div', { class: 'chips mt-s' }, list.map((a) => h('button', { class: 'chip-btn' + (sel.has(a.key) ? ' on' : ''), onclick: () => { sel.has(a.key) ? sel.delete(a.key) : sel.add(a.key); save(); } }, a.part || a.domain))))));
}
function pamusSave(s) {
  const P = D.pamus;
  outbox.put(`pm:${S.date}:${s.id}`, '/api/pamus', { date: S.date, student_id: s.id, grades: { ...(P.grades[s.id] || {}) }, book: s.book || '' }, 800);
}
function areaRow(s, a) {
  let out;
  const P = D.pamus;
  const map = P.grades[s.id] || (P.grades[s.id] = {});
  const v = map[a.key] || { grade: '', chips: [], memo: '' };
  const chipsFor = (g) => P.chips.filter((c) => c.area === a.key && String(c.grade || '').split(/[,·/\s]+/).includes(g));
  const set = (nv) => { if (!nv.grade && !nv.memo) delete map[a.key]; else map[a.key] = nv; pamusSave(s); const nx = areaRow(s, a); out.replaceWith(nx); };
  const row = h('div', { class: 'pm-row' });
  const gradeBtns = a.grades.map((g) => h('button', { class: `pm-g ${GRADE_CLS[g] || ''}`, 'aria-pressed': String(v.grade === g), title: P.parentLabel[g] || g, onclick: () => {
    const grade = v.grade === g ? '' : g;
    const chips = a.attitude && grade ? chipsFor(grade).map((c) => c.id) : [];
    set({ grade, chips, memo: v.memo });
  } }, g));
  row.append(h('div', { class: 'pm-name' }, a.attitude ? a.part : a.label), h('div', { class: 'pm-gs' }, gradeBtns));
  out = h('div', { class: 'pm-area' }, row);
  if (v.grade && !a.attitude) {
    const list = chipsFor(v.grade);
    if (list.length) out.append(h('div', { class: 'chips pm-chips' }, list.map((c) => h('button', { class: 'chip-btn small' + (v.chips.includes(c.id) ? ' on' : ''), onclick: () => {
      const ch = new Set(v.chips); ch.has(c.id) ? ch.delete(c.id) : ch.add(c.id); set({ ...v, chips: [...ch] });
    } }, c.label))));
  }
  if ((v.grade && !a.attitude) || v.memo) {
    const memo = h('input', { class: 'input pm-memo', value: v.memo || '', placeholder: '한 줄 메모 (선택) — 예: 오늘 처음으로 자기 문장을 발표함', oninput: () => {
      const cur = map[a.key] || { grade: v.grade, chips: v.chips, memo: '' }; cur.memo = memo.value; map[a.key] = cur; if (!cur.grade && !cur.memo) delete map[a.key]; pamusSave(s);
    } });
    out.append(memo);
  }
  return out;
}
function pamusCard(s) {
  const P = D.pamus;
  const sel = new Set(P.selected || []);
  const areas = P.areas.filter((a) => !a.attitude && sel.has(a.key));
  const att = P.areas.filter((a) => a.attitude);
  const g = P.grades[s.id] || {};
  const attDone = att.filter((a) => g[a.key]).length;
  const info = [s.book && `교재 ${s.book}`, s.planned && `진도 ${s.planned}`, s.hw && `숙제 ${s.hw}`, s.tests && `시험 ${s.tests}`].filter(Boolean).join(' · ');
  const st = h('span', { class: 'savest', 'data-ev': s.id });
  const rows = (list) => list.map((a) => areaRow(s, a));
  const attBox = h('details', { class: 'pm-att', open: attDone > 0 }, h('summary', null, `학습 태도${attDone ? ` (${attDone})` : ''} — 눈에 띌 때만`), ...rows(att));
  const style = P.styles[s.id] || {};
  const styleN = Object.keys(style).length;
  const card = h('section', { class: 'card card-pad ev-card' + (active(s) ? '' : ' off') },
    h('div', { class: 'row' }, h('b', { style: { fontSize: '16px' } }, s.name),
      s.reason ? h('span', { class: 'chip warn' }, s.reason) : s.att ? h('span', { class: 'chip ' + (s.att === '출석' ? 'ok' : s.att === '지각' ? 'warn' : 'bad') }, s.att) : h('span', { class: 'chip' }, '출석 미체크'),
      h('span', { class: 'grow' }), st),
    info ? h('div', { class: 'tiny muted mt-s' }, info) : null,
    areas.length ? h('div', { class: 'mt-s' }, rows(areas)) : h('div', { class: 'tiny muted mt-s' }, '위에서 오늘 평가할 영역을 먼저 골라 주세요.'),
    attBox,
    h('div', { class: 'row mt-s' },
      h('button', { class: 'btn small ghost', onclick: () => openStyle(s) }, styleN ? `학습 성향 ${Number(P.month.slice(5))}월 (${styleN}/6)` : `학습 성향 ${Number(P.month.slice(5))}월 체크 (월 1회)`),
      h('button', { class: 'btn small ghost', onclick: () => openWorks(s, S.date) }, icon('cam'), '결과물 사진')));
  paintSaveEl(st, s.id);
  return card;
}
function openStyle(s) {
  const P = D.pamus;
  const f = { ...(P.styles[s.id] || {}) };
  sheet(`${s.name} · ${Number(P.month.slice(5))}월 학습 성향`, (close) => {
    const save = async () => {
      try { const r = await api('/api/pamus/style', { month: P.month, student_id: s.id, fields: f }); P.styles[s.id] = r.fields; toast('저장했어요'); close(); draw(); } catch (e) { toast(e.message, true); }
    };
    return h('div', { class: 'stack' },
      h('div', { class: 'tiny muted' }, '한 달에 한 번, 해당하는 것만 고르세요. 고른 것은 "학습 모습"에 관찰과 지도 문장으로 들어가요.'),
      ...P.styleItems.map((it) => h('div', null, h('div', { class: 'small', style: { fontWeight: 650 } }, it.label),
        h('div', { class: 'chips mt-s' }, it.options.map((o) => h('button', { class: 'chip-btn' + (f[it.key] === o ? ' on' : ''), onclick: (e) => {
          f[it.key] = f[it.key] === o ? undefined : o; if (!f[it.key]) delete f[it.key];
          for (const b of e.currentTarget.parentNode.children) b.classList.toggle('on', b.textContent === f[it.key]);
        } }, o))))),
      h('div', { class: 'row', style: { justifyContent: 'flex-end' } }, h('button', { class: 'btn', onclick: close }, '취소'), h('button', { class: 'btn primary', onclick: save }, '저장')));
  });
}

// ── 오늘 수업한 항목 고르기 ──
function itemPicker() {
  const sel = new Set(D.selected || []);
  const saveItems = () => { D.selected = [...sel]; outbox.put(`evi:${S.date}:${classId}`, '/api/evals/items', { date: S.date, class_id: classId, items: D.selected }, 600); draw(); };
  const chip = (i) => h('button', { class: 'chip-btn' + (sel.has(i.id) ? ' on' : ''), onclick: () => { sel.has(i.id) ? sel.delete(i.id) : sel.add(i.id); saveItems(); } }, i.name);
  const area = D.items.filter((i) => i.group !== 'attitude');
  const att = D.items.filter((i) => i.group === 'attitude');
  return h('section', { class: 'card card-pad' },
    h('div', { class: 'row' }, h('h3', null, `${D.class.name} · 오늘 수업한 항목`),
      h('span', { class: 'small muted' }, `${sel.size}개 선택`), h('span', { class: 'grow' }),
      D.suggested && !(D.selected || []).length ? h('button', { class: 'btn small', onclick: () => { for (const id of D.suggested) sel.add(id); saveItems(); } }, '지난 수업과 같게') : null,
      sel.size ? h('button', { class: 'btn small ghost', onclick: () => { sel.clear(); saveItems(); } }, '모두 해제') : null),
    h('div', { class: 'tiny muted mt-s' }, '오늘 한 항목만 고르면 학생마다 그 항목만 나와요. 고르지 않은 항목은 주간 리포트에서 빠져요.'),
    h('div', { class: 'small mt-s', style: { fontWeight: 650 } }, '영역별 학습'), h('div', { class: 'chips mt-s' }, area.map(chip)),
    att.length ? h('div', { class: 'small mt', style: { fontWeight: 650 } }, '학습 태도') : null, att.length ? h('div', { class: 'chips mt-s' }, att.map(chip)) : null);
}

// ── 8가지 버튼 줄 ──
function markRow(item, isOn, onToggle) {
  return h('div', { class: 'ev-row' },
    h('div', { class: 'ev-name' }, item.name),
    h('div', { class: 'ev-marks' }, D.marks.map((m) => h('button', {
      class: `mk mk-${m.id}`, 'aria-pressed': String(isOn(m.id)), onclick: (e) => { onToggle(m.id); e.currentTarget.setAttribute('aria-pressed', String(isOn(m.id))); },
    }, m.label))));
}

function setMarks(s, item, list) {
  const map = D.evals[s.id] || (D.evals[s.id] = {});
  if (list.length) map[item] = list; else delete map[item];
  outbox.put(`ev:${S.date}:${s.id}`, '/api/evals', { date: S.date, student_id: s.id, marks: { ...map } }, 800);
}
function toggle(s, item, mark) {
  const cur = new Set((D.evals[s.id] || {})[item] || []);
  cur.has(mark) ? cur.delete(mark) : cur.add(mark);
  setMarks(s, item, [...cur]);
}

// ── 반 전체 한 번에 ──
function bulkCard() {
  const items = selectedItems();
  if (!items.length) return h('div');
  const targets = () => D.students.filter(active);
  const allHave = (item, mark) => { const t = targets(); return t.length > 0 && t.every((s) => ((D.evals[s.id] || {})[item] || []).includes(mark)); };
  return h('section', { class: 'card card-pad ev-bulk' },
    h('div', { class: 'row' }, h('h3', null, '반 전체 한 번에'), h('span', { class: 'tiny muted' }, '누르면 출석한 학생 모두에게 같은 평가가 들어가요. 다시 누르면 모두에게서 빠져요.')),
    ...items.map((i) => markRow(i, (m) => allHave(i.id, m), (m) => {
      const on = !allHave(i.id, m);
      for (const s of targets()) {
        const cur = new Set((D.evals[s.id] || {})[i.id] || []);
        on ? cur.add(m) : cur.delete(m);
        setMarks(s, i.id, [...cur]);
      }
      draw();
      toast(on ? `${i.name}: ${D.marks.find((x) => x.id === m).label} — ${targets().length}명` : `${i.name}: 모두에게서 뺐어요`);
    })));
}

// ── 학생 카드 ──
function studentCard(s) {
  const items = selectedItems();
  const notes = D.notes[s.id] || {};
  const filled = D.noteFields.filter(([k]) => notes[k]).length;
  const detail = h('div', { class: 'ev-detail' + (filled ? '' : ' hidden') },
    ...D.noteFields.map(([k, label]) => {
      const ph = k === 'done' ? (s.planned ? `예정: ${s.planned}` : '') : k === 'next_plan' ? (s.next ? `예정: ${s.next}` : '') : '';
      const ta = h('textarea', { class: 'input', rows: k === 'special' || k === 'memo' ? 2 : 1, value: notes[k] || '', placeholder: ph, oninput: () => {
        const n = D.notes[s.id] || (D.notes[s.id] = {});
        n[k] = ta.value;
        outbox.put(`dn:${S.date}:${s.id}`, '/api/daynotes', { date: S.date, student_id: s.id, fields: { ...n } }, 1500);
      } });
      return h('label', { class: 'field mt-s' }, h('span', { class: 'lbl' }, label), ta);
    }));
  const info = [s.book && `교재 ${s.book}`, s.planned && `진도 ${s.planned}`, s.hw && `숙제 ${s.hw}`, s.tests && `시험 ${s.tests}`].filter(Boolean).join(' · ');
  const st = h('span', { class: 'savest', 'data-ev': s.id });
  const card = h('section', { class: 'card card-pad ev-card' + (active(s) ? '' : ' off') },
    h('div', { class: 'row' }, h('b', { style: { fontSize: '16px' } }, s.name),
      s.reason ? h('span', { class: 'chip warn' }, s.reason) : s.att ? h('span', { class: 'chip ' + (s.att === '출석' ? 'ok' : s.att === '지각' ? 'warn' : 'bad') }, s.att) : h('span', { class: 'chip' }, '출석 미체크'),
      h('span', { class: 'grow' }), st),
    info ? h('div', { class: 'tiny muted mt-s' }, info) : null,
    items.length ? h('div', { class: 'mt-s' }, items.map((i) => markRow(i, (m) => ((D.evals[s.id] || {})[i.id] || []).includes(m), (m) => toggle(s, i.id, m))))
      : h('div', { class: 'tiny muted mt-s' }, '위에서 오늘 수업한 항목을 먼저 골라 주세요.'),
    h('div', { class: 'row mt-s' },
      h('button', { class: 'btn small ghost', onclick: () => detail.classList.toggle('hidden') }, filled ? `세부 기록 (${filled})` : '세부 기록 · 특별 코멘트 쓰기'),
      h('button', { class: 'btn small ghost', onclick: () => openWorks(s, S.date) }, icon('cam'), '결과물 사진')),
    detail);
  paintSaveEl(st, s.id);
  return card;
}

function paintSaveEl(el, sid) {
  const keys = [`ev:${S.date}:${sid}`, `dn:${S.date}:${sid}`, `pm:${S.date}:${sid}`];
  const labels = keys.map(saveLabel);
  const bad = labels.find((l) => l.cls === 'bad'), busy = labels.find((l) => l.cls === 'busy'), ok = labels.find((l) => l.cls === 'ok');
  const l = bad || busy || ok || { cls: '', text: '' };
  el.className = 'savest ' + l.cls; el.textContent = l.cls ? l.text : '';
  if (bad) el.onclick = () => outbox.flushAll();
}
function paintSave(key) {
  const m = key.match(/^(?:ev|dn|pm):[\d-]+:(\d+)$/);
  if (!m) return;
  const el = document.querySelector(`[data-ev="${m[1]}"]`);
  if (el) paintSaveEl(el, m[1]);
}

