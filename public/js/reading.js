// 리딩 리포트: 원서 한 권을 끝낸 학생에게 한 장짜리 리포트 (A4 인쇄 + 학부모 링크)

import { h, api, toast, kstToday, addDays, sheet, confirmBox, copyText } from './core.js';
import { S } from './state.js';

let B = null; // 책 목록·단계·평가 항목
let classes = [];
let classId = Number(sessionStorage.getItem('cm_read_class') || 0);
let root;

export async function renderReading(main) {
  root = main;
  const classSel = h('select', { class: 'input', style: { width: 'auto', minWidth: '160px' }, onchange: () => { classId = Number(classSel.value); sessionStorage.setItem('cm_read_class', classId); paint(); } });
  const toolbar = h('div', { class: 'toolbar' }, classSel,
    h('button', { class: 'btn small', onclick: () => window.open('/reading-form', '_blank') }, '빈 양식 인쇄'));
  const body = h('div', { id: 'rd-body' }, h('div', { class: 'empty' }, '불러오는 중…'));
  main.replaceChildren(toolbar, body);
  try {
    const [books, t] = await Promise.all([B ? B : api('/api/reading/books'), api(`/api/today?date=${kstToday()}&all=1`)]);
    B = books; classes = t.classes.filter((c) => (c.students || []).length);
  } catch (e) { body.replaceChildren(h('div', { class: 'note bad' }, e.message)); return; }
  if (!classes.length) { body.replaceChildren(h('div', { class: 'card empty' }, '담당 반이 없어요.')); return; }
  if (!classes.some((c) => c.id === classId)) classId = classes[0].id;
  classSel.replaceChildren(...classes.map((c) => h('option', { value: c.id, selected: c.id === classId }, `${c.name}${c.time ? ` · ${c.time}` : ''}`)));
  paint();
}

function paint() {
  const body = root.querySelector('#rd-body');
  const c = classes.find((x) => x.id === classId);
  const intro = h('div', { class: 'note', style: { marginBottom: '12px' } }, '원서 한 권을 끝낸 학생 이름 옆 "새 리포트"를 눌러 주세요. 책을 고르면 렉사일 지수와 읽기 단계, 다음 책이 자동으로 들어가요.');
  body.replaceChildren(intro, ...c.students.map((s) => studentRow(c, s)));
}

function studentRow(c, s) {
  const list = h('div', { class: 'row', style: { marginTop: '8px' } }, h('span', { class: 'tiny muted' }, '…'));
  const card = h('div', { class: 'card card-pad' },
    h('div', { class: 'row', style: { justifyContent: 'space-between' } },
      h('h3', null, s.name),
      h('button', { class: 'btn small primary', onclick: () => openForm(c, s, null, load) }, '+ 새 리포트')),
    list);
  async function load() {
    try {
      const r = await api(`/api/reading?student_id=${s.id}`);
      list.replaceChildren(...(r.list.length ? r.list.map((x) => h('button', { class: 'chip line', style: { cursor: 'pointer' }, onclick: () => openForm(c, s, x, load) },
        `📖 ${x.data.book || '책'} · ${String(x.created_at || '').slice(5, 10).replace('-', '/')}${x.viewed_at ? ' · 학부모 확인' : ''}`))
        : [h('span', { class: 'tiny muted' }, '아직 리딩 리포트가 없어요')]));
    } catch (e) { list.replaceChildren(h('span', { class: 'tiny', style: { color: 'var(--bad)' } }, e.message)); }
  }
  load();
  return card;
}

function seriesOf(id) { return B.series.find((x) => x.id === id); }
function lexText(sid, title) {
  const se = seriesOf(sid); if (!se) return '';
  const b = se.books.find((x) => x.title === title);
  return b && b.lexile ? b.lexile : `${se.range} (시리즈)`;
}
function nextOf(sid, title) {
  const se = seriesOf(sid); if (!se) return '';
  const i = se.books.findIndex((x) => x.title === title);
  return i >= 0 && i < se.books.length - 1 ? se.books[i + 1].title : '';
}

function openForm(c, s, rec, reload) {
  const today = kstToday();
  const d = rec ? JSON.parse(JSON.stringify(rec.data)) : { series: '', book: '', lexile: '', step: 0, from: addDays(today, -28), to: today, ratings: {}, words: '', grammar: '', writing: '', hq: '', ha: '', comment: '', next_book: '', goal: '혼자서 끝까지 읽기' };
  if (!d.ratings) d.ratings = {};
  let saved = rec ? { id: rec.id, token: rec.token } : null;

  const inp = (key, ph, opts = {}) => h(opts.area ? 'textarea' : 'input', { class: 'input', rows: opts.rows || 2, placeholder: ph || '', value: d[key] || '', oninput: (e) => { d[key] = e.target.value; } });
  const field = (label, el, hint) => h('label', { class: 'field' }, h('span', { class: 'lbl' }, label), el, hint ? h('span', { class: 'tiny muted' }, hint) : null);

  const lexInp = inp('lexile', '예: 190L');
  const wordsInp = inp('words', '책을 고르면 워크북 단어가 들어가요');
  const writeInp = inp('writing', '책을 고르면 워크북 쓰기 활동이 들어가요');
  const hqInp = h('input', { class: 'input', placeholder: '아래 질문을 누르거나 직접 적어 주세요', value: d.hq || '', oninput: (e) => { d.hq = e.target.value; d.htag = ''; } });
  const commentInp = inp('comment', '짧은 메모만 적고 "AI로 쓰기"를 눌러도 돼요 (예: 단어 잘 외움, 쓰기 대문자 연습 중)', { area: true, rows: 3 });
  const qBox = h('div', { class: 'row', style: { gap: '6px', marginTop: '6px' } });
  const bookOf = () => { const se = seriesOf(d.series); return se ? se.books.find((x) => x.title === d.book) : null; };
  const paintQs = () => {
    const b = bookOf();
    qBox.replaceChildren(...((b && b.qs) || []).map((q) => h('button', { type: 'button', class: 'chip line', style: { cursor: 'pointer', whiteSpace: 'normal', textAlign: 'left', padding: '6px 10px', fontWeight: 500 },
      onclick: () => { d.hq = q.q; d.htag = q.tag; hqInp.value = q.q; } }, h('b', { style: { color: 'var(--accent)', marginRight: '4px' } }, q.tag), q.q)));
  };
  const nextInp = inp('next_book', '다음에 읽을 책');
  const stepSel = h('select', { class: 'input', onchange: () => { d.step = Number(stepSel.value); } },
    h('option', { value: 0 }, '고르기'), ...B.steps.map((x) => h('option', { value: x.n, selected: Number(d.step) === x.n }, `STEP ${x.n} · ${x.name} (${x.desc})`)));
  const bookSel = h('select', { class: 'input', onchange: () => {
    d.book = bookSel.value;
    d.lexile = lexText(d.series, d.book); lexInp.value = d.lexile;
    d.next_book = nextOf(d.series, d.book); nextInp.value = d.next_book;
    const b = bookOf(), se = seriesOf(d.series);
    if (b && b.words && b.words.length) { d.words = b.words.join(', '); wordsInp.value = d.words; }
    if (se && se.writing) { d.writing = se.writing; writeInp.value = d.writing; }
    d.hq = ''; d.htag = ''; hqInp.value = ''; paintQs();
  } });
  const fillBooks = () => {
    const se = seriesOf(d.series);
    bookSel.replaceChildren(h('option', { value: '' }, se ? '책 고르기' : '먼저 시리즈를 골라 주세요'),
      ...(se ? se.books.map((b) => h('option', { value: b.title, selected: b.title === d.book }, `${b.title}${b.lexile ? ` · ${b.lexile}` : ''}`)) : []));
  };
  const seriesSel = h('select', { class: 'input', onchange: () => {
    d.series = seriesSel.value; d.book = ''; fillBooks();
    const se = seriesOf(d.series); if (se) { d.step = se.step; stepSel.value = String(se.step); }
  } }, h('option', { value: '' }, '시리즈 고르기'), ...B.series.map((x) => h('option', { value: x.id, selected: x.id === d.series }, x.name)));
  fillBooks(); paintQs();

  const ratingRows = B.ratingRows.map(([k, label]) => {
    const pick = h('div', { class: 'pick' });
    const paintPick = () => pick.replaceChildren(...B.levels.map((l, i) => h('button', { type: 'button', class: 'ok', 'aria-pressed': String(d.ratings[k] === i + 1), onclick: () => { d.ratings[k] = d.ratings[k] === i + 1 ? 0 : i + 1; paintPick(); } }, l)));
    paintPick();
    return h('div', { style: { margin: '0 0 10px' } }, h('div', { class: 'small', style: { fontWeight: 650, marginBottom: '5px' } }, label), pick);
  });

  const date = (key) => h('input', { type: 'date', class: 'input', value: d[key] || '', onchange: (e) => { d[key] = e.target.value; } });
  const after = h('div', { class: 'row', style: { marginTop: '12px' } });
  const paintAfter = () => after.replaceChildren(...(saved ? [
    h('button', { class: 'btn', onclick: () => window.open(`/rr/${saved.token}`, '_blank') }, '미리보기 · 인쇄'),
    h('button', { class: 'btn', onclick: () => copyText(`${location.origin}/rr/${saved.token}`) }, '학부모 링크 복사'),
    h('button', { class: 'btn ghost', style: { marginLeft: 'auto' }, onclick: async () => {
      if (!(await confirmBox('리포트 지우기', `${s.name} 학생의 "${d.book}" 리딩 리포트를 지울까요?`, '지우기', true))) return;
      await api('/api/reading', { student_id: s.id, id: saved.id, delete: true }); toast('지웠어요'); sh.close(); reload();
    } }, '지우기')] : []));
  paintAfter();

  const aiBtn = h('button', { type: 'button', class: 'btn small', onclick: async () => {
    if (!d.book) { toast('먼저 읽은 책을 골라 주세요', true); return; }
    aiBtn.disabled = true; aiBtn.textContent = '쓰는 중…';
    try { const r = await api('/api/reading/comment', { student_id: s.id, data: d }); d.comment = r.text; commentInp.value = r.text; toast('AI가 썼어요. 읽어 보고 고쳐 주세요'); }
    catch (e) { toast(e.message, true); }
    aiBtn.disabled = false; aiBtn.textContent = '✨ AI로 쓰기';
  } }, '✨ AI로 쓰기');
  const saveBtn = h('button', { class: 'btn primary', onclick: async () => {
    if (!d.book) { toast('읽은 책을 골라 주세요', true); return; }
    saveBtn.disabled = true;
    try {
      const r = await api('/api/reading', { student_id: s.id, id: saved && saved.id, data: d });
      saved = { id: r.id, token: r.token }; Object.assign(d, r.data);
      lexInp.value = d.lexile || ''; nextInp.value = d.next_book || '';
      toast('저장했어요'); paintAfter(); reload();
    } catch (e) { toast(e.message, true); }
    saveBtn.disabled = false;
  } }, '저장');

  const sh = sheet(`${s.name} · 리딩 리포트`, h('div', null,
    h('div', { class: 'grid2' }, field('시리즈', seriesSel), field('읽은 책', bookSel)),
    h('div', { class: 'grid2' }, field('이번 책 렉사일', lexInp, '책을 고르면 자동으로 들어가요'), field('지금 읽기 단계', stepSel)),
    h('div', { class: 'grid2' }, field('학습 시작', date('from')), field('학습 끝', date('to'))),
    field('핵심 단어', wordsInp),
    field('문장 · 문법', inp('grammar', '예: Biscuit wants ~. (~을 원해요)')),
    field('쓰기 활동', writeInp),
    h('div', { class: 'field' }, h('span', { class: 'lbl' }, '학습 평가'), ...ratingRows),
    h('div', { class: 'field' }, h('span', { class: 'lbl' }, '하브루타 질문'), hqInp, qBox),
    field('아이의 생각', inp('ha', '아이가 대답한 말을 그대로 적어 주세요', { area: true })),
    h('div', { class: 'field' }, h('div', { class: 'row', style: { justifyContent: 'space-between' } }, h('span', { class: 'lbl' }, '선생님 한마디'), aiBtn), commentInp),
    h('div', { class: 'grid2' }, field('다음 책', nextInp, '시리즈 다음 권이 자동으로 들어가요'), field('목표', inp('goal', '예: 혼자서 끝까지 읽기'))),
    h('div', { class: 'row', style: { justifyContent: 'flex-end' } }, saveBtn),
    after));
}
