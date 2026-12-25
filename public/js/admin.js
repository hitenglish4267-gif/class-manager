// 관리 (원장님): 학원 · 선생님 · 과정 · 반 · 학생 · 문구 · 발송 방식 · 일정

import { h, $, api, icon, toast, sheet, outbox, saveLabel, saveState, confirmBox, copyText, debounce, kstToday, addDays, DOW_KO } from './core.js';
import { S } from './state.js';
import { parseDelimited, readTableFile, mapStudents, studentsFromPdf } from './parse.js';
import { refreshTitle } from './main.js';

let A = null; // 관리 데이터
const SECTIONS = [['aca', '학원'], ['teachers', '선생님'], ['courses', '과정'], ['classes', '반'], ['students', '학생'], ['hw', '숙제 버튼'], ['tpl', '메시지 문구'], ['cushion', '쿠션 멘트'], ['send', '발송 방식'], ['schedule', '발송 일정'], ['att', '출결 알림'], ['pamus', 'PAMUS 문장 은행'], ['evalitems', '평가 항목'], ['growth', '성장 리포트'], ['media', '사진·영상'], ['export', '기록 내려받기']];

function setSetting(key, value, delay = 800) {
  A.settings[key] = value;
  outbox.put(`set:${key}`, '/api/admin/settings', { key, value }, delay);
}
const field = (label, input, hint) => h('label', { class: 'field' }, h('span', { class: 'lbl' }, label), input, hint ? h('div', { class: 'tiny muted', style: { marginTop: '4px' } }, hint) : null);
const section = (id, title, ...kids) => h('section', { class: 'card card-pad', id: `sec-${id}`, style: { scrollMarginTop: '120px' } }, h('div', { class: 'row', style: { marginBottom: '12px' } }, h('h3', null, title), h('span', { class: 'savest small', style: { marginLeft: 'auto' }, 'data-sec': id })), ...kids);

export async function renderAdmin(main) {
  main.replaceChildren(h('div', { class: 'empty' }, '불러오는 중…'));
  try { A = await api('/api/admin'); S.meta = await api('/api/meta'); } catch (e) { main.replaceChildren(h('div', { class: 'note bad' }, e.message)); return; }
  const nav = h('div', { class: 'admin-nav' }, SECTIONS.map(([id, l]) => h('button', { class: 'tab', onclick: () => $(`#sec-${id}`).scrollIntoView({ behavior: 'smooth' }) }, l)));
  main.replaceChildren(nav,
    h('div', { class: 'stack' }, secAcademy(), secTeachers(), secCourses(), secClasses(), secStudents(), secHw(), secTemplates(), secCushions(), secSend(), secSchedule(), secAtt(), secPamus(), secEvalItems(), secGrowth(), secMedia(), secExport()));
  const off = outbox.on((key) => {
    if (!key.startsWith('set:')) return;
    const st = saveState.get(key);
    if (st && st.state === 'ok' && st.res && st.res.warnings && st.res.warnings.length) toast(st.res.warnings[0], true);
    const lab = saveLabel(key);
    for (const el of document.querySelectorAll('[data-sec]')) if (el.dataset.watch && el.dataset.watch.split(',').includes(key)) { el.className = 'savest small ' + lab.cls; el.textContent = lab.cls ? lab.text : ''; }
  });
  S.stopPoll = () => off();
  const watch = { aca: 'set:academy,set:director_phone,set:academy_phone', hw: 'set:hw_buttons,set:reasons,set:tests', tpl: 'set:sms_templates', cushion: 'set:cushions', send: 'set:kakao', schedule: 'set:schedule', att: 'set:att_alerts,set:sms_templates', evalitems: 'set:eval', growth: 'set:growth' };
  for (const [id, keys] of Object.entries(watch)) { const el = document.querySelector(`[data-sec="${id}"]`); if (el) el.dataset.watch = keys; }
  if (location.hash.includes('admin') && !A.settings.academy) $('#sec-aca input')?.focus();
}

// ───────── 학원 ─────────
function secAcademy() {
  const name = h('input', { class: 'input', value: A.settings.academy || '', placeholder: '예: 파머스어학원 진영캠퍼스', oninput: () => { setSetting('academy', name.value.trim()); S.meta.academy = name.value.trim(); refreshTitle(); } });
  const phone = h('input', { class: 'input', value: A.settings.director_phone || '', inputmode: 'tel', placeholder: '010-0000-0000', oninput: () => setSetting('director_phone', phone.value.trim()) });
  const acaPhone = h('input', { class: 'input', value: A.settings.academy_phone || '', inputmode: 'tel', placeholder: '055-000-0000', oninput: () => setSetting('academy_phone', acaPhone.value.trim()) });
  return section('aca', '학원 정보',
    !A.settings.academy ? h('div', { class: 'note warn', style: { marginBottom: '12px' } }, '먼저 학원 이름부터 정해 주세요. 학부모 메시지의 {학원} 자리에 들어가요.') : null,
    h('div', { class: 'grid2' }, field('학원 이름', name, '메시지 맨 앞 [학원 이름]에 들어가요'), field('원장님 휴대폰', phone, '테스트 알림톡을 받을 번호예요')),
    h('div', { class: 'grid2 mt' }, field('학원 연락처 (문의 번호)', acaPhone, '알림톡의 #{학원연락처} 칸에 들어가요')),
    h('div', { class: 'row mt' },
      h('span', { class: 'small muted grow' }, '앱 주소: ', h('code', null, A.settings.base_url || location.origin)),
      h('button', { class: 'btn small', onclick: changeDirectorPw }, '원장 비밀번호 바꾸기')));
}
function changeDirectorPw() {
  sheet('원장 비밀번호 바꾸기', (close) => {
    const p1 = h('input', { class: 'input', type: 'password', autocomplete: 'new-password', placeholder: '새 비밀번호 (4자 이상)' });
    const p2 = h('input', { class: 'input', type: 'password', autocomplete: 'new-password', placeholder: '한 번 더' });
    return h('div', { class: 'stack' }, p1, p2, h('button', { class: 'btn primary block', onclick: async () => {
      if (p1.value !== p2.value) return toast('두 비밀번호가 달라요', true);
      try { await api('/api/admin/director-password', { password: p1.value }); toast('바꿨어요'); close(); } catch (e) { toast(e.message, true); }
    } }, '바꾸기'));
  });
}

// ───────── 선생님 ─────────
function secTeachers() {
  const list = h('div');
  const draw = () => list.replaceChildren(...(A.teachers.filter((t) => t.active).length ? A.teachers.filter((t) => t.active).map((t) => h('div', { class: 'row', style: { padding: '8px 0', borderBottom: '1px solid var(--line)' } },
    h('b', { class: 'grow' }, t.name), t.has_pw ? null : h('span', { class: 'chip warn' }, '비밀번호 없음'),
    h('span', { class: 'small muted' }, `${A.classes.filter((c) => c.teacher_id === t.id).length}개 반`),
    h('button', { class: 'btn small', onclick: () => editTeacher(t, draw) }, '이름·비밀번호'),
    h('button', { class: 'btn small ghost danger', onclick: async () => {
      if (!(await confirmBox(`${t.name} 선생님을 내보낼까요?`, '더 이상 로그인할 수 없게 돼요. 지난 기록은 그대로 남아요.', '내보내기', true))) return;
      await api('/api/admin/teacher', { id: t.id, delete: true }); t.active = 0; draw(); toast('내보냈어요');
    } }, '내보내기'))) : [h('div', { class: 'muted small' }, '아직 등록된 선생님이 없어요.')]));
  draw();
  const name = h('input', { class: 'input', placeholder: '선생님 이름' });
  const pw = h('input', { class: 'input', type: 'password', placeholder: '비밀번호 (4자 이상)', autocomplete: 'new-password' });
  return section('teachers', '선생님',
    h('p', { class: 'small muted', style: { margin: '0 0 8px' } }, '선생님마다 비밀번호를 정해서 알려 주세요. 로그인 화면에서 이름을 고르고 비밀번호를 넣으면 자기 반만 보여요.'),
    list,
    h('div', { class: 'grid3 mt' }, name, pw, h('button', { class: 'btn primary', onclick: async () => {
      try {
        const r = await api('/api/admin/teacher', { name: name.value, password: pw.value });
        A.teachers.push({ id: r.id, name: name.value.trim(), active: 1, has_pw: pw.value ? 1 : 0 }); name.value = ''; pw.value = ''; draw(); toast('추가했어요');
      } catch (e) { toast(e.message, true); }
    } }, icon('plus'), '선생님 추가')));
}
function editTeacher(t, draw) {
  sheet(`${t.name} 선생님`, (close) => {
    const name = h('input', { class: 'input', value: t.name });
    const pw = h('input', { class: 'input', type: 'password', placeholder: '새 비밀번호 (바꿀 때만)', autocomplete: 'new-password' });
    return h('div', { class: 'stack' }, field('이름', name), field('비밀번호', pw, '바꾸면 그 선생님은 다시 로그인해야 해요'),
      h('button', { class: 'btn primary block', onclick: async () => {
        try { await api('/api/admin/teacher', { id: t.id, name: name.value, password: pw.value || undefined }); t.name = name.value.trim(); if (pw.value) t.has_pw = 1; draw(); toast('저장했어요'); close(); }
        catch (e) { toast(e.message, true); }
      } }, '저장하기'));
  });
}

// ───────── 과정 ─────────
function secCourses() {
  const list = h('div', { class: 'stack' });
  const draw = () => list.replaceChildren(...S.meta.courses.map((c) => {
    const inp = h('input', { class: 'input', value: c.name, oninput: () => { c.name = inp.value; outbox.put(`course:${c.id}`, '/api/admin/course', { id: c.id, name: inp.value }, 800); } });
    return h('div', { class: 'row nowrap' }, inp, h('button', { class: 'icon-btn', 'aria-label': '과정 지우기', onclick: async () => {
      if (!(await confirmBox(`"${c.name}" 과정을 지울까요?`, '반·진도표는 그대로 남고, 과정 탭에서만 빠져요.', '지우기', true))) return;
      await api('/api/admin/course', { id: c.id, delete: true }); S.meta.courses = S.meta.courses.filter((x) => x.id !== c.id); draw();
    } }, icon('trash')));
  }));
  draw();
  const add = h('input', { class: 'input', placeholder: '새 과정 이름 (예: 중등 문법)' });
  return section('courses', '과정 (탭)',
    h('p', { class: 'small muted', style: { margin: '0 0 8px' } }, '오늘 수업 화면과 진도표 목록이 이 과정 탭으로 나뉘어 보여요. 이름을 바꾸면 자동 저장돼요.'),
    list, h('div', { class: 'row nowrap mt' }, add, h('button', { class: 'btn', onclick: async () => {
      try { const r = await api('/api/admin/course', { name: add.value }); S.meta.courses.push({ id: r.id, name: add.value.trim() }); add.value = ''; draw(); } catch (e) { toast(e.message, true); }
    } }, icon('plus'), '추가')));
}

// ───────── 반 ─────────
const daysLabel = (days) => { const d = String(days || '').split(',').filter(Boolean).map(Number); if (d.join() === '1,2,3,4,5') return '월~금'; return d.map((x) => DOW_KO[x]).join('·') || '요일 없음'; };
function secClasses() {
  const list = h('div', { class: 'card', style: { boxShadow: 'none' } });
  const draw = () => {
    const tName = (id) => (A.teachers.find((t) => t.id === id) || {}).name;
    const cName = (id) => (S.meta.curricula.find((c) => c.id === id) || {}).name;
    const coName = (id) => (S.meta.courses.find((c) => c.id === id) || {}).name;
    list.replaceChildren(...(A.classes.length ? A.classes.map((c) => h('div', { class: 'list-item', onclick: () => editClass(c, draw) },
      h('div', { class: 'grow' }, h('b', null, c.name),
        h('div', { class: 'small muted' }, [c.type === 'individual' ? '개별수업' : '그룹수업', daysLabel(c.days), c.time, c.room, tName(c.teacher_id) || '선생님 미지정'].filter(Boolean).join(' · ')),
        h('div', { class: 'small muted' }, [coName(c.course_id) || '과정 미지정', c.type === 'individual' ? '진도표는 학생마다' : (cName(c.curriculum_id) ? [`${cName(c.curriculum_id)}${c.cur_days ? ` ${daysLabel(c.cur_days)}` : ''}`, ...(() => { try { return (JSON.parse(c.tracks || '[]') || []).map((t) => `${cName(t.curriculum_id) || ''}${t.days ? ` ${daysLabel(t.days)}` : ''}`); } catch { return []; } })()].join(' + ') : '진도표 미지정')].join(' · '))),
      h('span', { class: 'small muted' }, `${A.students.filter((s) => s.class_id === c.id).length}명`), icon('right'))) : [h('div', { class: 'empty' }, '아직 반이 없어요')]));
  };
  draw();
  return section('classes', '반', list, h('button', { class: 'btn mt', onclick: () => editClass(null, draw) }, icon('plus'), '반 추가'));
}

async function lessonOptions(curId) {
  if (!curId) return [];
  try { return (await api(`/api/lessons?curriculum_id=${curId}`)).lessons; } catch { return []; }
}

function curriculumPicker(courseSel, curId, startSeq) {
  const cur = h('select', { class: 'input' });
  const start = h('select', { class: 'input' });
  async function fillCur() {
    const cid = Number(courseSel.value) || null;
    const list = S.meta.curricula.filter((c) => !cid || c.course_id === cid || c.id === curId);
    cur.replaceChildren(h('option', { value: '' }, list.length ? '진도표 고르기' : '이 과정에 진도표가 없어요'), ...list.map((c) => h('option', { value: c.id, selected: c.id === curId }, c.name)));
    await fillStart();
  }
  async function fillStart() {
    const L = await lessonOptions(Number(cur.value) || null);
    start.replaceChildren(h('option', { value: '' }, L.length ? '첫 차시부터' : '-'), ...L.map((l) => h('option', { value: l.seq, selected: startSeq != null && Number(startSeq) === l.seq }, `${l.seq}. ${l.title}`)));
  }
  courseSel.addEventListener('change', () => { curId = null; fillCur(); });
  cur.addEventListener('change', () => { startSeq = null; fillStart(); });
  fillCur();
  return { cur, start };
}

// 요일 고르기 (Set을 바로 바꿔요)
function dayPicker(set) {
  return h('div', { class: 'pick' }, [1, 2, 3, 4, 5, 6, 0].map((d) => h('button', { class: 'ok', 'aria-pressed': String(set.has(String(d))), style: { minWidth: '40px' }, onclick: (e) => { set.has(String(d)) ? set.delete(String(d)) : set.add(String(d)); e.currentTarget.setAttribute('aria-pressed', String(set.has(String(d)))); } }, DOW_KO[d])));
}
// 추가 진도표 한 줄: 진도표(모든 과정) + 시작 차시 + 요일
function trackRow(t, onRemove) {
  const cur = h('select', { class: 'input' }, h('option', { value: '' }, '진도표 고르기'),
    S.meta.courses.map((co) => { const list = S.meta.curricula.filter((x) => x.course_id === co.id); return list.length ? h('optgroup', { label: co.name }, list.map((x) => h('option', { value: x.id, selected: x.id === t.curriculum_id }, x.name))) : null; }),
    (() => { const list = S.meta.curricula.filter((x) => !S.meta.courses.some((co) => co.id === x.course_id)); return list.length ? h('optgroup', { label: '과정 없음' }, list.map((x) => h('option', { value: x.id, selected: x.id === t.curriculum_id }, x.name))) : null; })());
  const start = h('select', { class: 'input' });
  const days = new Set(String(t.days || '').split(',').filter(Boolean));
  async function fillStart() {
    const L = await lessonOptions(Number(cur.value) || null);
    start.replaceChildren(h('option', { value: '' }, L.length ? '첫 차시부터' : '-'), ...L.map((l) => h('option', { value: l.seq, selected: t.start_seq != null && Number(t.start_seq) === l.seq }, `${l.seq}. ${l.title}`)));
  }
  cur.addEventListener('change', () => { t.start_seq = null; fillStart(); });
  fillStart();
  const el = h('div', { class: 'card card-pad', style: { boxShadow: 'none' } },
    h('div', { class: 'grid2' }, field('추가 진도표', cur), field('몇 차시부터 시작', start)),
    field('이 진도표 요일', dayPicker(days)),
    h('button', { class: 'btn small ghost danger mt-s', onclick: () => { el.remove(); onRemove(); } }, '이 진도표 빼기'));
  el.read = () => ({ key: t.key, curriculum_id: Number(cur.value) || null, start_seq: start.value !== '' ? Number(start.value) : null, days: [...days].sort().join(',') });
  return el;
}

function editClass(c, draw) {
  const isNew = !c;
  c = c || { name: '', type: 'group', days: '1,2,3,4,5', time: '', room: '', teacher_id: null, course_id: S.course !== 'all' ? Number(S.course) : null, curriculum_id: null, start_seq: null };
  sheet(isNew ? '반 추가' : (/반$/.test(c.name) ? c.name : `${c.name} 반`), (close) => {
    let type = c.type;
    const days = new Set(String(c.days || '').split(',').filter(Boolean));
    const name = h('input', { class: 'input', value: c.name, placeholder: '예: 리딩 A반' });
    const typeSeg = h('div', { class: 'seg' }, [['group', '그룹수업'], ['individual', '개별수업']].map(([v, l]) => h('button', { 'aria-pressed': String(type === v), onclick: (e) => { type = v; for (const b of typeSeg.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); curBox.classList.toggle('hidden', type === 'individual'); indNote.classList.toggle('hidden', type !== 'individual'); } }, l)));
    const dayBox = h('div', { class: 'pick' }, [1, 2, 3, 4, 5, 6, 0].map((d) => h('button', { class: 'ok', 'aria-pressed': String(days.has(String(d))), style: { minWidth: '44px' }, onclick: (e) => { days.has(String(d)) ? days.delete(String(d)) : days.add(String(d)); e.currentTarget.setAttribute('aria-pressed', String(days.has(String(d)))); } }, DOW_KO[d])));
    const time = h('input', { class: 'input', value: c.time || '', placeholder: '예: 16:00' });
    const rooms = [...new Set(A.classes.map((x) => x.room).filter(Boolean))];
    const room = h('input', { class: 'input', value: c.room || '', placeholder: '예: 1관', list: 'rooms-dl' });
    const dl = h('datalist', { id: 'rooms-dl' }, rooms.map((r) => h('option', { value: r })));
    const teacher = h('select', { class: 'input' }, h('option', { value: '' }, '선생님 고르기'), A.teachers.filter((t) => t.active).map((t) => h('option', { value: t.id, selected: t.id === c.teacher_id }, t.name)));
    const course = h('select', { class: 'input' }, h('option', { value: '' }, '과정 고르기'), S.meta.courses.map((x) => h('option', { value: x.id, selected: x.id === c.course_id }, x.name)));
    const picker = curriculumPicker(course, c.curriculum_id, c.start_seq);
    const curDays = new Set(String(c.cur_days || '').split(',').filter(Boolean));
    let extra = []; try { extra = JSON.parse(c.tracks || '[]') || []; } catch { extra = []; }
    const rows = [];
    const tracksList = h('div', { class: 'stack' });
    const addRow = (t) => { const r = trackRow(t, () => { rows.splice(rows.indexOf(r), 1); }); rows.push(r); tracksList.append(r); };
    extra.forEach(addRow);
    const nextKey = () => String(Math.max(1, ...rows.map((r) => Number(r.read().key) || 1)) + 1);
    const curBox = h('div', { class: 'stack' + (type === 'individual' ? ' hidden' : '') },
      h('div', { class: 'grid2' }, field('진도표 (과정을 먼저 고르세요)', picker.cur), field('몇 차시부터 시작', picker.start)),
      field('이 진도표 요일 (안 고르면 수업하는 모든 요일)', dayPicker(curDays)),
      tracksList,
      h('button', { class: 'btn small', onclick: () => addRow({ key: nextKey(), curriculum_id: null, start_seq: null, days: '' }) }, icon('plus'), '진도표 하나 더 (예: 화·금 영어홀릭)'),
      h('div', { class: 'tiny muted' }, '요일마다 다른 교재를 하면 진도표를 더 넣으세요. 진도는 진도표마다 따로 이어져요. 선생님이 오늘 수업 화면에서 그날 한 진도표를 바꾸거나 둘 다 고를 수 있어요.'));
    const indNote = h('div', { class: 'note small' + (type === 'individual' ? '' : ' hidden') }, '개별수업은 학생마다 진도표를 따로 지정해요 (학생 설정이나 오늘 수업 화면에서).');
    return h('div', { class: 'stack' },
      field('반 이름', name), typeSeg,
      field('수업 요일', dayBox),
      h('div', { class: 'grid3' }, field('수업 시간', time), field('교실', room), field('담당 선생님', teacher)), dl,
      field('과정', course), curBox, indNote,
      h('div', { class: 'row mt' },
        !isNew ? h('button', { class: 'btn ghost danger', onclick: async () => {
          if (!(await confirmBox(`${c.name} 반을 지울까요?`, '지난 수업 기록은 그대로 남아요. 이 반 학생들은 다른 반으로 옮겨 주세요.', '지우기', true))) return;
          await api('/api/admin/class', { id: c.id, delete: true }); A.classes = A.classes.filter((x) => x.id !== c.id); draw(); close();
        } }, '반 지우기') : null,
        h('button', { class: 'btn primary', style: { marginLeft: 'auto' }, onclick: async () => {
          const body = { id: c.id, name: name.value, type, days: [...days].sort().join(','), time: time.value, room: room.value, teacher_id: Number(teacher.value) || null, course_id: Number(course.value) || null, curriculum_id: type === 'group' ? Number(picker.cur.value) || null : null, start_seq: type === 'group' && picker.start.value !== '' ? Number(picker.start.value) : null,
            cur_days: [...curDays].sort().join(','), tracks: type === 'group' ? rows.map((r) => r.read()).filter((t) => t.curriculum_id) : [] };
          try {
            const r = await api('/api/admin/class', body);
            const saved = { ...body, tracks: JSON.stringify(body.tracks) };
            if (isNew) A.classes.push({ ...saved, id: r.id }); else Object.assign(c, saved);
            draw(); close(); toast('저장했어요');
          } catch (e) { toast(e.message, true); }
        } }, '저장하기')));
  });
}

// ───────── 학생 ─────────
function secStudents() {
  let q = '', cls = '';
  const list = h('div', { class: 'card', style: { boxShadow: 'none', maxHeight: '520px', overflow: 'auto' } });
  const count = h('span', { class: 'small muted' });
  const draw = () => {
    const cName = (id) => (A.classes.find((c) => c.id === id) || {}).name || '반 없음';
    const rows = A.students.filter((s) => (!q || s.name.includes(q) || String(s.phone || '').includes(q.replace(/\D/g, '') || '@@') || (s.card_no && q.replace(/\D/g, '') && s.card_no.includes(q.replace(/\D/g, '')))) && (!cls || String(s.class_id) === cls));
    count.textContent = `${rows.length}명`;
    list.replaceChildren(...(rows.length ? rows.map((s) => h('div', { class: 'list-item', onclick: () => editStudent(s, draw) },
      h('b', { style: { minWidth: '64px' } }, s.name), h('span', { class: 'small muted grow' }, cName(s.class_id)),
      s.card_no ? h('span', { class: 'chip', title: '학원증 번호' }, `🪪 ${s.card_no}`) : null,
      h('span', { class: 'small muted' }, fmtPhone(s.phone)), s.phone ? null : h('span', { class: 'chip warn' }, '번호 없음'))) : [h('div', { class: 'empty' }, A.students.length ? '찾는 학생이 없어요' : '아직 학생이 없어요. "명단 불러오기"로 한 번에 넣을 수 있어요.')]));
  };
  draw();
  const search = h('input', { class: 'input', placeholder: '이름·전화·학원증 번호 찾기', oninput: debounce(() => { q = search.value.trim(); draw(); }, 150) });
  const filter = h('select', { class: 'input', onchange: () => { cls = filter.value; draw(); } }, h('option', { value: '' }, '모든 반'), A.classes.map((c) => h('option', { value: c.id }, c.name)));
  return section('students', '학생',
    h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => importStudents(draw) }, '명단 불러오기 (엑셀·PDF·붙여넣기)'), h('button', { class: 'btn', onclick: () => editStudent(null, draw) }, icon('plus'), '학생 추가'), h('button', { class: 'btn', onclick: () => matchCards(draw) }, '🪪 학원증 번호 맞추기')),
    h('div', { class: 'grid2 mt' }, search, filter), h('div', { class: 'row mt-s' }, count, h('span', { class: 'tiny muted' }, '· 학생을 지워도 지난 수업 기록은 남아요')), h('div', { class: 'mt-s' }, list));
}
function fmtPhone(p) { const d = String(p || '').replace(/\D/g, ''); if (d.length === 11) return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`; if (d.length === 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`; return d; }

function editStudent(s, draw) {
  const isNew = !s;
  s = s || { name: '', class_id: null, phone: '', course_id: null, curriculum_id: null, start_seq: null, msg_style: '' };
  sheet(isNew ? '학생 추가' : s.name, (close) => {
    const name = h('input', { class: 'input', value: s.name });
    const phone = h('input', { class: 'input', value: fmtPhone(s.phone), inputmode: 'tel', placeholder: '010-0000-0000' });
    const card = h('input', { class: 'input', value: s.card_no || '', inputmode: 'numeric', maxlength: 6, placeholder: '예: 100001' });
    const cls = h('select', { class: 'input' }, h('option', { value: '' }, '반 고르기'), A.classes.map((c) => h('option', { value: c.id, selected: c.id === s.class_id }, `${c.name}${c.type === 'individual' ? ' (개별)' : ''}`)));
    const course = h('select', { class: 'input' }, h('option', { value: '' }, '과정 고르기'), S.meta.courses.map((x) => h('option', { value: x.id, selected: x.id === s.course_id }, x.name)));
    const picker = curriculumPicker(course, s.curriculum_id, s.start_seq);
    const indBox = h('div', { class: 'stack' }, h('div', { class: 'note small' }, '이 학생만의 교재·진도예요. 과정을 먼저 고르면 그 과정 진도표만 보여요. 교재를 2권 이상 하면 오늘 수업 화면의 "+ 교재 추가"로 더하세요.'), h('div', { class: 'grid3' }, field('과정', course), field('진도표', picker.cur), field('시작 차시', picker.start)));
    const soloBox = h('input', { type: 'checkbox', checked: !!s.solo });
    const soloRow = h('label', { class: 'check small' }, soloBox, '개별 진도 (반 진도와 다른 책·진도를 써요 — 중등부 등)');
    const paintInd = () => { const c = A.classes.find((x) => x.id === Number(cls.value)); const group = c && c.type !== 'individual'; soloRow.classList.toggle('hidden', !group); indBox.classList.toggle('hidden', !(c && (c.type === 'individual' || soloBox.checked))); if (c && !course.value && c.course_id) { course.value = c.course_id; course.dispatchEvent(new Event('change')); } };
    soloBox.addEventListener('change', paintInd);
    cls.addEventListener('change', paintInd); paintInd();
    const style = h('select', { class: 'input' }, [['', '전체 설정 따름'], ['basic', '알림톡 기본형'], ['cushion', '알림톡 쿠션멘트형']].map(([v, l]) => h('option', { value: v, selected: s.msg_style === v }, l)));
    return h('div', { class: 'stack' },
      h('div', { class: 'grid2' }, field('이름', name), field('학부모 번호', phone)),
      field('학원증 번호', card, '숙제 앱 학원증 바코드 아래 6자리 숫자와 같아요'), field('반', cls), soloRow, indBox,
      field('메시지 형식', style, '알림톡 템플릿을 넣은 경우에만 쓰여요'),
      !isNew && s.code ? h('div', { class: 'row' }, h('span', { class: 'small muted grow' }, '사진·영상 모아 보기 링크 (로그인 없이 열려요)'), h('button', { class: 'btn small', onclick: () => copyText(`${location.origin}/g/${s.code}`) }, icon('link'), '링크 복사')) : null,
      h('div', { class: 'row mt' },
        !isNew ? h('button', { class: 'btn ghost danger', onclick: async () => {
          if (!(await confirmBox(`${s.name} 학생을 지울까요?`, '명단과 오늘 수업 화면에서 빠져요. 지난 수업 기록은 그대로 남아요.', '지우기', true))) return;
          await api('/api/admin/student', { id: s.id, delete: true }); A.students = A.students.filter((x) => x.id !== s.id); draw(); close();
        } }, '학생 지우기') : null,
        h('button', { class: 'btn primary', style: { marginLeft: 'auto' }, onclick: async () => {
          const c = A.classes.find((x) => x.id === Number(cls.value));
          const ind = c && (c.type === 'individual' || soloBox.checked);
          const body = { solo: !!(c && c.type !== 'individual' && soloBox.checked), id: s.id, name: name.value, phone: phone.value, class_id: Number(cls.value) || null, course_id: Number(course.value) || (c ? c.course_id : null), curriculum_id: ind ? Number(picker.cur.value) || null : s.curriculum_id, start_seq: ind && picker.start.value !== '' ? Number(picker.start.value) : (ind ? null : s.start_seq), msg_style: style.value, card_no: card.value.replace(/\D/g, '') };
          try {
            const r = await api('/api/admin/student', body);
            body.phone = String(phone.value).replace(/\D/g, '');
            if (isNew) A.students.push({ ...body, id: r.id }); else Object.assign(s, body);
            A.students.sort((a, b) => a.name.localeCompare(b.name, 'ko'));
            draw(); close(); toast('저장했어요');
          } catch (e) { toast(e.message, true); }
        } }, '저장하기')));
  });
}

// 숙제 앱 학원증 바코드 번호를 이 앱 학생 명단에 똑같이 넣기
function matchCards(draw) {
  sheet('🪪 학원증 번호 맞추기', (close) => {
    const out = h('div');
    const paste = h('textarea', { class: 'input', rows: 4, placeholder: '새로 학원증을 만든 학생만 넣을 때: 반 · 이름 · 번호를 한 줄에 한 명씩\n예) Verta 김다솜 100006' });
    const parsePaste = () => paste.value.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
      const no = (l.match(/\d{6}/) || [''])[0];
      const parts = l.replace(no, ' ').split(/[\t,·|]+|\s+/).map((x) => x.trim()).filter(Boolean);
      return parts.length >= 2 ? { cls: parts[0], name: parts.slice(1).join(''), no } : { cls: '', name: parts[0] || '', no };
    }).filter((r) => r.name && r.no);
    let last = null;
    const run = async (src, preview) => {
      out.replaceChildren(h('div', { class: 'muted small' }, preview ? '확인하는 중…' : '넣는 중…'));
      try {
        const r = await api('/api/admin/students/cardnos', { ...src, preview });
        if (!preview) {
          const fresh = await api('/api/admin'); A.students = fresh.students; draw();
          toast(`학원증 번호 ${r.matched}명 맞췄어요`);
        }
        show(r, src, preview);
      } catch (e) { out.replaceChildren(h('div', { class: 'note bad' }, e.message)); }
    };
    const list = (title, arr, cls) => arr.length ? h('div', { class: `note ${cls} small mt-s` }, h('b', null, `${title} ${arr.length}명: `), arr.map((x) => `${x.name}${x.cls ? `(${x.cls})` : ''}`).join(', ')) : null;
    function show(r, src, preview) {
      last = src;
      out.replaceChildren(
        h('div', { class: 'note ok' }, h('b', null, preview ? `${r.total}명 중 ${r.matched}명을 찾았어요.` : `${r.matched}명 학원증 번호를 넣었어요.`), ` (새로 넣음·바뀜 ${r.changed}명 · 이미 같음 ${r.same}명)`),
        list('이 앱 명단에서 못 찾은 학생', r.unmatched, 'warn'),
        list('같은 이름이 여러 명이라 못 정한 학생', r.ambiguous, 'warn'),
        list('이 앱에만 있고 학원증 번호가 없는 학생', r.noCard, ''),
        r.unmatched.length || r.ambiguous.length ? h('div', { class: 'tiny muted mt-s' }, '못 찾은 학생은 이름이 두 앱에서 다르게 적혀 있을 수 있어요. 학생을 눌러 "학원증 번호" 칸에 직접 적어 주세요.') : null,
        preview ? h('div', { class: 'row mt', style: { justifyContent: 'flex-end' } }, h('button', { class: 'btn primary', disabled: !r.matched, onclick: () => run(last, false) }, `${r.matched}명 저장하기`)) : h('div', { class: 'row mt', style: { justifyContent: 'flex-end' } }, h('button', { class: 'btn', onclick: close }, '닫기')));
    }
    return h('div', { class: 'stack' },
      h('div', { class: 'note small' }, '숙제 앱 학원증 바코드 번호를 학생 이름으로 찾아 그대로 넣어요. 같은 이름이 여러 명이면 반 이름으로 구분해요. 먼저 확인 화면이 나오고, 저장을 눌러야 바뀌어요.'),
      h('button', { class: 'btn primary', onclick: () => run({ useHomework: true }, true) }, '숙제 앱 학원증 번호 그대로 넣기 (103명)'),
      h('div', { class: 'tiny muted mt-s' }, '숙제 앱에 새 학생이 생기면 아래에 붙여 넣어도 돼요.'),
      paste,
      h('div', { class: 'row', style: { justifyContent: 'flex-end' } }, h('button', { class: 'btn', onclick: () => { const rows = parsePaste(); if (!rows.length) { toast('반 · 이름 · 6자리 번호를 한 줄에 한 명씩 적어 주세요', true); return; } run({ rows }, true); } }, '붙여 넣은 번호 확인하기')),
      out);
  });
}

function importStudents(draw) {
  sheet('학생 명단 불러오기', (close) => {
    let rows = [];
    const out = h('div');
    const paste = h('textarea', { class: 'input', rows: 5, placeholder: '엑셀에서 이름 · 반 · 학부모 번호 칸을 복사해 붙여 넣으세요.\n제목줄이 있어도 되고 없어도 돼요.', oninput: () => { rows = mapStudents(parseDelimited(paste.value)); preview(); } });
    const file = h('input', { type: 'file', class: 'hidden', accept: '.xlsx,.xlsm,.csv,.txt,.pdf,.xls', onchange: async () => {
      const f = file.files[0]; if (!f) return;
      out.replaceChildren(h('div', { class: 'muted small' }, '읽는 중…'));
      try {
        const r = await readTableFile(f);
        rows = r.rows ? mapStudents(r.rows) : studentsFromPdf(r.pdfLines, A.classes.map((c) => c.name));
        preview();
      } catch (e) { out.replaceChildren(h('div', { class: 'note bad' }, e.message)); }
      file.value = '';
    } });
    const saveBtn = h('button', { class: 'btn primary', disabled: true, onclick: async () => {
      saveBtn.disabled = true;
      try {
        const r = await api('/api/admin/students/import', { rows });
        toast(`새 학생 ${r.added}명 · 번호·반 바뀜 ${r.updated}명${r.createdClasses ? ` · 새 반 ${r.createdClasses}개` : ''}`);
        const fresh = await api('/api/admin'); A.students = fresh.students; A.classes = fresh.classes;
        close(); renderAdmin(document.querySelector('main.view'));
      } catch (e) { toast(e.message, true); saveBtn.disabled = false; }
    } }, '저장하기');
    function preview() {
      saveBtn.disabled = !rows.length;
      if (!rows.length) { out.replaceChildren(h('div', { class: 'note warn' }, '읽은 학생이 없어요. 이름 · 반 · 번호가 들어간 표를 붙여 넣어 주세요.')); return; }
      const existing = new Set(A.students.map((s) => s.name.replace(/\s+/g, '')));
      const classNames = new Set(A.classes.map((c) => c.name.replace(/\s+/g, '')));
      const newClasses = [...new Set(rows.map((r) => r.class).filter((c) => c && !classNames.has(c.replace(/\s+/g, ''))))];
      out.replaceChildren(
        h('div', { class: 'note ok' }, h('b', null, `${rows.length}명을 읽었어요.`), ' 칸을 눌러 바로 고칠 수 있어요. 같은 이름이 이미 있으면 번호와 반만 바뀌어요.'),
        newClasses.length ? h('div', { class: 'note warn mt-s small' }, `처음 보는 반: ${newClasses.join(', ')} — 저장하면 새 반(그룹수업, 월~금)으로 만들어져요.`) : null,
        h('div', { class: 'card mt-s', style: { maxHeight: '340px', overflow: 'auto' } }, h('table', { class: 'tbl', style: { minWidth: '520px' } },
          h('thead', null, h('tr', null, h('th', null, '이름'), h('th', null, '반'), h('th', null, '학부모 번호'), h('th', null, ''), h('th', null, ''))),
          h('tbody', null, rows.map((r, i) => {
            const d = String(r.phone).replace(/\D/g, '');
            const bad = d && !/^0?1\d{8,9}$/.test(d);
            return h('tr', null,
              h('td', null, h('input', { class: 'input', style: { minWidth: '80px' }, value: r.name, oninput: (e) => { r.name = e.target.value; } })),
              h('td', null, h('input', { class: 'input', style: { minWidth: '96px' }, value: r.class, oninput: (e) => { r.class = e.target.value; } })),
              h('td', null, h('input', { class: 'input', value: r.phone, style: bad ? { borderColor: 'var(--bad)', minWidth: '130px' } : { minWidth: '130px' }, oninput: (e) => { r.phone = e.target.value; } })),
              h('td', null, existing.has(r.name.replace(/\s+/g, '')) ? h('span', { class: 'chip info' }, '번호·반 바꿈') : h('span', { class: 'chip ok' }, '새 학생')),
              h('td', null, h('button', { class: 'icon-btn', 'aria-label': '빼기', onclick: () => { rows.splice(i, 1); preview(); } }, icon('x'))));
          })))));
    }
    return h('div', { class: 'stack' },
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => file.click() }, '엑셀·PDF 파일 올리기'), h('span', { class: 'small muted' }, '또는 아래에 붙여 넣기'), file),
      paste, out, h('div', { class: 'row', style: { justifyContent: 'flex-end' } }, h('button', { class: 'btn', onclick: close }, '취소'), saveBtn));
  });
}

// ───────── 숙제 버튼 · 사유 ─────────
function secHw() {
  const btns = h('textarea', { class: 'input', rows: 8, value: (A.settings.hw_buttons || []).join('\n'), oninput: () => setSetting('hw_buttons', btns.value.split('\n').map((x) => x.trim()).filter(Boolean)) });
  const reasons = h('textarea', { class: 'input', rows: 4, value: (A.settings.reasons || []).join('\n'), oninput: () => setSetting('reasons', reasons.value.split('\n').map((x) => x.trim()).filter(Boolean)) });
  const T = A.settings.tests = { kinds: ['Vocabulary', 'Unit', 'Final'], pass: 70, ...(A.settings.tests || {}) };
  const saveTests = () => { setSetting('tests', { ...T }); S.meta.tests = { ...T }; };
  const kinds = h('textarea', { class: 'input', rows: 3, value: (T.kinds || []).join('\n'), oninput: () => { T.kinds = kinds.value.split('\n').map((x) => x.trim()).filter(Boolean); saveTests(); } });
  const pass = h('input', { class: 'input', type: 'number', min: 0, max: 100, value: T.pass, style: { maxWidth: '120px' }, oninput: () => { T.pass = Number(pass.value) || 0; saveTests(); } });
  return section('hw', '숙제 버튼 · 출결 사유 · 시험',
    h('div', { class: 'grid2' }, field('숙제 버튼 (한 줄에 하나)', btns, '"오늘 숙제" 칸 아래 버튼으로 보여요'), field('출결 사유 (한 줄에 하나)', reasons, '사유를 고른 학생은 즉시 알림·일간 리포트에서 빠져요')),
    h('div', { class: 'grid2 mt' }, field('시험 종류 (한 줄에 하나)', kinds, '오늘 수업 화면 학생 칸에 버튼으로 보여요'),
      field('"좋음" 기준 점수 (%)', pass, '맞은 수/문항 수가 이 점수 이상이면 좋음, 아래면 재시험으로 자동 표시돼요 (직접 바꿀 수도 있어요)')));
}

// ───────── 메시지 문구 ─────────
const PH_DAILY = ['학원', '학생명', '반', '날짜', '출석', '오늘 할 일', '숙제', '다음 수업', '지난 숙제 내용', '지난 숙제 결과', '시험', '선생님 한마디', '사진 링크', '인사', '출석 멘트', '숙제 멘트', '시험 멘트', '마무리'];
const PH_PERIOD = ['학원', '학생명', '반', '기간', '대상월', '출석 요약', '숙제 완료율', '진도', '시험 요약', '코멘트', '인사', '주간 멘트', '마무리'];
function tplEditor(kind, label) {
  const ta = h('textarea', { class: 'input', rows: 12, value: A.settings.sms_templates[kind] || '', oninput: save });
  const warn = h('div', { class: 'note warn small hidden mt-s' }, '#{…} 칸은 알림톡용이에요. "발송 방식"의 알림톡 칸에 넣어 주세요.');
  function save() { warn.classList.toggle('hidden', !/#\{/.test(ta.value)); setSetting('sms_templates', { ...A.settings.sms_templates, [kind]: ta.value }); }
  const ph = kind === 'weekly' || kind === 'monthly' ? PH_PERIOD : PH_DAILY;
  const chips = h('div', { class: 'ph-chips' }, ph.map((p) => h('button', { type: 'button', onclick: () => {
    const s = ta.selectionStart ?? ta.value.length; ta.setRangeText(`{${p}}`, s, ta.selectionEnd ?? s, 'end'); ta.focus(); save();
  } }, `{${p}}`)));
  warn.classList.toggle('hidden', !/#\{/.test(ta.value));
  return h('div', { class: 'mt' }, h('div', { class: 'row' }, h('b', { class: 'grow' }, label),
    h('button', { class: 'btn small ghost', onclick: () => { ta.value = A.defaults.sms[kind]; save(); toast('추천 문구로 바꿨어요'); } }, '추천 문구로 바꾸기')), chips, ta, warn);
}
function secTemplates() {
  return section('tpl', '메시지 문구 (문자)',
    h('p', { class: 'small muted', style: { margin: 0 } }, '{ } 칸은 자동으로 채워져요. 내용이 빈 줄(예: 한마디를 안 쓴 날, 사진이 없는 날)은 자동으로 빠져요. 칸 이름을 눌러 넣을 수 있어요.'),
    tplEditor('daily', '일간 리포트'), tplEditor('missing', '미제출 알림'), tplEditor('weekly', '주간 리포트'), tplEditor('monthly', '월간 리포트'));
}

// ───────── 쿠션 멘트 ─────────
function secCushions() {
  const keys = Object.keys(A.defaults.cushionLabels);
  return section('cushion', '쿠션 멘트 (AI 없이, 무료)',
    h('p', { class: 'small muted', style: { margin: '0 0 6px' } }, '상황별 문장 중 하나가 학생·날짜마다 골라져서 메시지에 들어가요. 미리보기를 다시 만들어도 같은 학생·같은 날은 같은 문장이에요. 한 줄에 하나씩, 원장님 말투로 적어 주세요. {학생명} {학원}도 쓸 수 있어요.'),
    h('div', { class: 'grid2' }, keys.map((k) => {
      const ta = h('textarea', { class: 'input', rows: 4, value: (A.settings.cushions[k] || []).join('\n'), oninput: () => setSetting('cushions', { ...A.settings.cushions, [k]: ta.value.split('\n').map((x) => x.trim()).filter(Boolean) }) });
      return h('div', { class: 'field' }, h('div', { class: 'row' }, h('span', { class: 'lbl grow', style: { margin: 0 } }, A.defaults.cushionLabels[k]),
        h('button', { class: 'btn small ghost', onclick: () => { ta.value = A.defaults.cushions[k].join('\n'); ta.dispatchEvent(new Event('input')); } }, '추천')), ta);
    })));
}

// ───────── 발송 방식 (솔라피 · 알림톡) ─────────
function secSend() {
  const k = A.settings.kakao = { pfId: '', style: 'basic', templates: [], only: true, ...A.settings.kakao };
  const saveKakao = () => setSetting('kakao', { ...k, templates: k.templates }, 700);
  const status = h('div', { class: 'stack' });
  async function loadStatus() {
    status.replaceChildren(h('div', { class: 'muted small' }, '확인 중…'));
    let st; try { st = await api('/api/admin/solapi'); } catch (e) { status.replaceChildren(h('div', { class: 'note bad' }, e.message)); return; }
    status.replaceChildren(
      st.ready ? h('div', { class: 'note ok' }, h('b', null, '솔라피 연결됨'), st.error ? ` · 잔액 확인 실패: ${st.error}` : st.balance != null ? ` · 잔액 ${Number(st.balance).toLocaleString()}원` : '')
        : h('div', { class: 'note warn' }, h('b', null, '아직 솔라피 연결 전이에요. '), '아래 3가지를 Cloudflare에 "비밀(Secret)"로 넣어 주세요. 채팅이나 코드에는 넣지 마세요.'),
      h('dl', { class: 'kv' },
        h('dt', null, 'API Key'), h('dd', null, st.keyPrefix ? `${st.keyPrefix} (${st.keyLength}자)` : '없음'),
        h('dt', null, 'API Secret'), h('dd', null, st.secretLength ? `${st.secretLength}자` : '없음'),
        h('dt', null, '발신번호'), h('dd', null, st.sender || '없음')),
      !st.ready ? h('ol', { class: 'steps' },
        h('li', null, 'Cloudflare → Workers & Pages → ', h('b', null, 'class-manager'), ' → Settings → Variables and Secrets → ', h('b', null, '+ Add')),
        h('li', null, 'Type은 ', h('b', null, 'Secret'), ', 이름은 ', h('code', null, 'SOLAPI_API_KEY'), ' / ', h('code', null, 'SOLAPI_API_SECRET'), ' / ', h('code', null, 'SOLAPI_SENDER'), ' (발신번호, 숫자만)'),
        h('li', null, '세 개 모두 넣고 ', h('b', null, 'Deploy'), '를 누른 뒤 아래 "다시 확인"을 눌러 주세요.')) : null,
      h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: loadStatus }, '다시 확인'),
        k.only ? h('span', { class: 'tiny muted' }, '알림톡 전용이라 문자 테스트는 없어요. 아래 템플릿마다 "알림톡 테스트"를 눌러 확인해 주세요.') : h('button', { class: 'btn small primary', onclick: async () => {
          try { const r = await api('/api/admin/test-sms', { phone: A.settings.director_phone }); r.ok ? toast(`${fmtPhone(r.to)}으로 테스트 문자를 보냈어요`) : toast(r.error, true); } catch (e) { toast(e.message, true); }
        } }, '나에게 테스트 문자'), h('span', { class: 'tiny muted' }, A.settings.director_phone ? `받는 번호: ${A.settings.director_phone}` : '받는 번호: 발신번호 (학원 정보에서 원장님 휴대폰을 넣으면 그 번호로)')));
  }
  loadStatus();

  const pf = h('input', { class: 'input', value: k.pfId, placeholder: 'KA01PF…', oninput: () => { k.pfId = pf.value.trim(); saveKakao(); } });
  const styleSeg = h('div', { class: 'seg' }, [['basic', '전체 기본형'], ['cushion', '전체 쿠션형']].map(([v, l]) => h('button', { 'aria-pressed': String(k.style === v), onclick: (e) => { k.style = v; for (const b of styleSeg.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); saveKakao(); } }, l)));
  const tplBox = h('div', { class: 'stack' });
  const KINDS = ['daily', 'daily_photo', 'missing', 'hw5', 'growth', 'weekly', 'monthly', 'att', 'late'];
  const basicOnly = A.defaults.basicOnly || [];
  const drawTpl = () => {
    tplBox.replaceChildren(...KINDS.map((kind) => h('div', { class: 'card card-pad', style: { boxShadow: 'none', background: '#fbfaf7' } },
      h('b', null, A.defaults.kinds[kind]),
      ...(basicOnly.includes(kind) ? ['basic'] : ['basic', 'cushion']).map((style) => {
        const t = k.templates.find((x) => x.kind === kind && x.style === style);
        const label = style === 'basic' ? '기본형' : '쿠션멘트형';
        if (!t) return h('div', { class: 'row mt-s' }, h('span', { class: 'small muted grow' }, `${label}: 비어 있음 → ${style === 'basic' ? '문자로 나가요' : '기본형으로 나가요'}`),
          h('button', { class: 'btn small', onclick: () => { k.templates.push({ uid: 'n' + Date.now(), kind, style, templateId: '', text: '', approved: style === 'basic' }); saveKakao(); drawTpl(); } }, icon('plus'), `${label} 칸 추가`));
        return tplSlot(t, label, kind, style, saveKakao, () => { k.templates = k.templates.filter((x) => x !== t); saveKakao(); drawTpl(); });
      }))));
  };
  drawTpl();
  const link = `${location.origin}/g/#{사진코드}`;
  return section('send', '발송 방식',
    h('div', { class: 'sec-title', style: { marginTop: 0 } }, '솔라피 인증 방식'), oauthCard(loadStatus),
    h('div', { class: 'sec-title' }, '솔라피 (문자 발송)'), status,
    h('div', { class: 'sec-title' }, '카카오 알림톡'),
    h('label', { class: 'switch', style: { marginBottom: '10px' } }, h('input', { type: 'checkbox', checked: k.only, onchange: (e) => { k.only = e.target.checked; saveKakao(); toast(k.only ? '알림톡 전용으로 바꿨어요 (문자는 보내지 않아요)' : '문자도 함께 보내요'); } }),
      h('b', null, '알림톡 전용'), h('span', { class: 'small muted' }, ' — 문자(SMS/LMS)는 보내지 않고, 알림톡이 실패해도 문자로 대신 보내지 않아요')),
    k.only ? h('div', { class: 'note warn small', style: { marginBottom: '10px' } }, '알림톡 전용이에요. 일간 리포트·미제출·주간·월간·출결 알림 중 템플릿을 등록한 종류만 보내져요. 템플릿이 없는 종류는 "템플릿 없음"으로 표시되고 보내지지 않아요.') : null,
    h('div', { class: 'note small' }, '처음엔 문자(SMS/LMS)로 나가요. 카카오 심사를 통과한 템플릿을 아래에 넣으면 그 종류는 알림톡으로 바뀌어요. 비워 둔 종류는 문자로 나가고, 알림톡이 실패하면 같은 내용을 문자로 대신 보내요. (친구톡은 끝나고 광고용 브랜드 메시지로 바뀌어서, 수업 안내는 알림톡을 써요)'),
    h('div', { class: 'grid2 mt' }, field('카카오 채널 ID (pfId)', pf, '솔라피 → 카카오 채널 연동 화면의 KA01PF… 값'), field('메시지 형식', styleSeg, '학생마다 따로 정하려면 관리 → 학생에서')),
    h('div', { class: 'note small mt' }, h('b', null, '사진 버튼 만들기: '), '알림톡 템플릿에 "웹링크" 버튼을 추가하고 주소를 아래처럼 넣으세요. 버튼을 누르면 그 학생의 사진·영상 모아 보기가 열려요.',
      h('div', { class: 'row mt-s' }, h('code', { class: 'grow' }, link), h('button', { class: 'btn small', onclick: () => copyText(link) }, '복사'))),
    h('div', { class: 'mt' }, tplBox));
}

// ───────── 솔라피 OAuth2 (콘솔 발급) ─────────
function oauthCard(reloadStatus) {
  const box = h('div', { class: 'stack' });
  const result = h('div');
  async function load() {
    let st;
    try { const all = await api('/api/admin/solapi'); st = { ...all.oauth, mode: all.mode }; } catch (e) { box.replaceChildren(h('div', { class: 'note bad' }, e.message)); return; }
    const okMark = (b) => (b ? '✓ 있음' : '✕ 없음');
    const statusNote = st.status === 'reissue'
      ? h('div', { class: 'note bad' }, h('b', null, '재발급이 필요해요. '), st.error || '', h('br'), '솔라피 콘솔에서 토큰을 재발급하고, Cloudflare의 SOLAPI_REFRESH_TOKEN 값을 새 값으로 바꿔 주세요.')
      : st.error ? h('div', { class: 'note warn' }, st.error) : null;
    const expNote = st.daysLeft != null && st.daysLeft <= 10
      ? h('div', { class: 'note ' + (st.daysLeft <= 3 ? 'bad' : 'warn') }, `솔라피 권한이 ${Math.max(0, st.daysLeft)}일 뒤 만료돼요 (90일마다 재발급). 미리 재발급해 SOLAPI_REFRESH_TOKEN을 바꿔 주세요.`) : null;
    const testOk = st.testOkAt && (Date.now() - Date.parse(st.testOkAt.replace(' ', 'T') + '+09:00') < 7 * 864e5);
    box.replaceChildren(
      h('div', { class: 'row' }, h('span', { class: 'small' }, '지금 쓰는 방식'),
        h('span', { class: 'chip ' + (st.mode === 'oauth2' ? 'ok' : 'dark') }, st.mode === 'oauth2' ? 'OAuth2 (토큰)' : 'API Key'),
        st.mode === 'oauth2' ? h('span', { class: 'tiny muted' }, '저녁 자동 발송·수동 발송·출결 알림 모두 OAuth2로 나가요') : h('span', { class: 'tiny muted' }, 'OAuth2 테스트를 통과하면 바꿀 수 있어요')),
      h('dl', { class: 'kv' },
        h('dt', null, 'SOLAPI_REFRESH_TOKEN'), h('dd', null, okMark(st.hasSeed)),
        h('dt', null, 'TOKEN_ENC_KEY'), h('dd', null, okMark(st.hasEncKey)),
        h('dt', null, 'SOLAPI_SENDER'), h('dd', null, okMark(st.hasSender)),
        h('dt', null, '토큰 상태'), h('dd', null, !st.stored ? '아직 없음' : st.status === 'reissue' ? '재발급 필요' : st.accessValid ? '연결됨 (Access Token 유효)' : '대기 (필요할 때 자동 발급)'),
        st.issuedAt ? h('dt', null, '토큰 넣은 날') : null, st.issuedAt ? h('dd', null, `${st.issuedAt.slice(0, 10)} (재발급까지 ${st.daysLeft}일)`) : null,
        st.lastRefreshAt ? h('dt', null, '마지막 갱신') : null, st.lastRefreshAt ? h('dd', null, st.lastRefreshAt) : null,
        st.testOkAt ? h('dt', null, '테스트 통과') : null, st.testOkAt ? h('dd', null, st.testOkAt) : null),
      statusNote, expNote,
      !(st.hasSeed && st.hasEncKey) ? h('div', { class: 'note warn small' }, 'Cloudflare → class-manager → 설정 → 변수 및 비밀에서 SOLAPI_REFRESH_TOKEN과 TOKEN_ENC_KEY를 "비밀(Secret)"로 넣고 배포한 뒤 "다시 확인"을 눌러 주세요.') : null,
      h('div', { class: 'row' },
        h('button', { class: 'btn small', onclick: load }, '다시 확인'),
        h('button', { class: 'btn small primary', disabled: !(st.hasSeed && st.hasEncKey && st.hasSender), onclick: runTest }, '① OAuth2 연결 테스트'),
        st.mode === 'oauth2'
          ? h('button', { class: 'btn small', onclick: () => switchMode('apikey') }, 'API Key로 되돌리기')
          : h('button', { class: 'btn small dark', disabled: !testOk, title: testOk ? '' : '테스트를 먼저 통과해 주세요', onclick: () => switchMode('oauth2') }, '② 자동 발송도 OAuth2로 바꾸기')),
      result);
  }
  async function runTest(e) {
    e.target.disabled = true;
    result.replaceChildren(h('div', { class: 'muted small' }, '테스트 중… (원장님 휴대폰으로 테스트 문자가 가요)'));
    try {
      const r = await api('/api/admin/oauth-test', {});
      result.replaceChildren(h('div', { class: 'note ' + (r.passed ? 'ok' : 'bad') },
        h('b', null, r.passed ? '테스트 통과! 이제 "자동 발송도 OAuth2로 바꾸기"를 누를 수 있어요.' : '테스트 실패 — 아래 빨간 줄을 확인해 주세요'),
        h('ol', { class: 'steps', style: { marginTop: '8px' } }, r.steps.map((s) => h('li', { style: { color: s.ok ? 'inherit' : 'var(--bad)' } }, `${s.ok ? '✓' : '✕'} ${s.name}: ${s.detail}`)))));
      const keep = result.firstChild; await load(); result.replaceChildren(keep);
    } catch (err) { result.replaceChildren(h('div', { class: 'note bad' }, err.message)); e.target.disabled = false; }
  }
  async function switchMode(mode) {
    const ok = await confirmBox(mode === 'oauth2' ? 'OAuth2로 바꿀까요?' : 'API Key로 되돌릴까요?',
      mode === 'oauth2' ? '지금부터 저녁 자동 발송, 수동 발송, 출결 알림이 모두 OAuth2 토큰으로 나가요.\n카카오 채널·템플릿·학생 정보·발송 일정은 그대로예요.' : '다시 API Key / Secret 방식으로 보내요.', '바꾸기');
    if (!ok) return;
    try { await api('/api/admin/auth-mode', { mode }); toast('바꿨어요'); load(); reloadStatus && reloadStatus(); } catch (e) { toast(e.message, true); }
  }
  load();
  return box;
}

function tplSlot(t, label, kind, style, saveKakao, remove) {
  const checks = h('div', { class: 'fields-check' });
  const runCheck = debounce(async () => {
    if (!t.text.trim() && !(t.buttonUrl || '').trim()) { checks.replaceChildren(); return; }
    try {
      const r = await api('/api/admin/kakao-check', { text: t.text, buttonUrl: t.buttonUrl || '' });
      checks.replaceChildren(...(r.fields.length ? r.fields.map((f) => h('span', { class: 'chip ' + (f.ok ? 'ok' : 'bad'), title: f.ok ? '자동으로 채워져요' : '앱이 모르는 칸이에요' }, `${f.ok ? '✓' : '✕'} #{${f.name}}`)) : [h('span', { class: 'tiny muted' }, '#{…} 칸이 없어요')]));
    } catch { /* */ }
  }, 300);
  const id = h('input', { class: 'input', value: t.templateId, placeholder: 'KA01TP…', oninput: () => { t.templateId = id.value.trim(); saveKakao(); } });
  const ta = h('textarea', { class: 'input', rows: 8, value: t.text, placeholder: '카카오에서 승인받은 문구를 그대로 붙여 넣으세요', oninput: () => { t.text = ta.value; saveKakao(); runCheck(); } });
  const photoUrl = kind === 'growth' ? `${location.origin}/r/#{리포트코드}` : `${location.origin}/g/#{사진코드}`;
  const btn = h('input', { class: 'input', value: t.buttonUrl || '', placeholder: photoUrl, oninput: () => { t.buttonUrl = btn.value.trim(); saveKakao(); runCheck(); } });
  const btnHelp = h('div', { class: 'tiny muted' }, kind === 'growth' ? '솔라피 템플릿의 "리포트 보기" 버튼 링크 주소를 그대로 적어 주세요. 예: ' : '사진 보기 버튼을 넣었다면, 솔라피 템플릿 버튼에 적은 링크 주소를 그대로 적어 주세요. 예: ', h('code', null, photoUrl), ' ',
    h('button', { class: 'btn small ghost', onclick: () => { btn.value = photoUrl; btn.dispatchEvent(new Event('input')); } }, '이 주소 넣기'));
  const approved = style === 'cushion' ? h('label', { class: 'check small' }, h('input', { type: 'checkbox', checked: t.approved !== false, onchange: (e) => { t.approved = e.target.checked; saveKakao(); } }), '승인 완료 (체크 안 하면 기본형으로 나가요)') : null;
  runCheck();
  return h('div', { class: 'mt', style: { borderTop: '1px solid var(--line)', paddingTop: '10px' } },
    h('div', { class: 'row' }, h('span', { class: 'chip dark' }, label), h('span', { class: 'grow' }),
      h('button', { class: 'btn small ghost', onclick: () => { ta.value = A.defaults.kakao[kind][style]; ta.dispatchEvent(new Event('input')); toast('카카오 심사에 낼 추천 문구를 넣었어요'); } }, '추천 문구'),
      h('button', { class: 'btn small', onclick: async () => {
        await outbox.flushAll();
        try { const r = await api('/api/admin/kakao-test', { uid: t.uid, phone: A.settings.director_phone }); r.ok ? toast(r.channel === 'kakao' ? '알림톡 테스트를 보냈어요' : '알림톡이 안 돼서 문자로 보냈어요') : toast(r.error, true); } catch (e) { toast(e.message, true); }
      } }, '알림톡 테스트'),
      h('button', { class: 'icon-btn', 'aria-label': '템플릿 지우기', onclick: remove }, icon('trash'))),
    h('div', { class: 'grid2 mt-s', style: { gridTemplateColumns: '1fr 2fr' } }, field('템플릿 ID', id), field('승인받은 문구', ta)), field('버튼 링크 주소 (선택)', btn), btnHelp, checks, approved);
}

// ───────── 발송 일정 ─────────
function secSchedule() {
  const s = A.settings.schedule;
  const save = () => { setSetting('schedule', { ...s }); S.meta.schedule = { ...s }; };
  const time = (key) => h('input', { class: 'input', type: 'time', value: s[key], step: 600, onchange: (e) => { s[key] = e.target.value; save(); } });
  const sw = (key, label) => h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: !!s[key], onchange: (e) => { s[key] = e.target.checked; save(); } }), label);
  const pol = A.settings.send_policy = { director_only: true, copy: 'sample', ...(A.settings.send_policy || {}) };
  const savePol = () => { setSetting('send_policy', { ...pol }); S.meta.send_policy = { ...pol }; };
  const polBox = h('div', { class: 'card card-pad', style: { boxShadow: 'none', marginBottom: '12px' } },
    h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: pol.director_only !== false, onchange: (e) => { pol.director_only = e.target.checked; savePol(); } }), h('b', null, '원장님이 승인해야 알림톡 발송 (자동 발송 안 함)')),
    h('div', { class: 'tiny muted mt-s' }, '켜 두면 아래 "자동 발송" 설정과 상관없이, 원장님이 메시지 화면에서 "지금 보내기"를 눌러야만 학부모님께 가요. 선생님은 체크만 할 수 있어요.'),
    h('div', { class: 'row mt' }, h('span', { class: 'small' }, '원장님께 사본'),
      h('select', { class: 'input', style: { width: 'auto' }, onchange: (e) => { pol.copy = e.target.value; savePol(); } },
        [['sample', '종류별 1건씩 (추천)'], ['all', '보낸 것 전부'], ['off', '받지 않기']].map(([v, l]) => h('option', { value: v, selected: pol.copy === v }, l)))),
    h('div', { class: 'tiny muted mt-s' }, '학부모님이 받은 문구 그대로 원장님 휴대폰(학원 정보의 "원장님 휴대폰")으로도 보내요. 사본도 알림톡 1건 요금(약 14원)이 들고 하루 한도에 포함돼요. 보낸 문구는 메시지 → "보낸 내역"에서도 모두 볼 수 있어요.'));
  return section('schedule', '발송 일정', polBox,
    field('반 시간대별 미리 만들기', h('input', { class: 'input', value: s.daily_slots || '', placeholder: '16:00, 17:00, 18:00, 18:45, 19:20', onchange: (e) => { s.daily_slots = e.target.value; save(); } }), '이 시간마다 그때까지 쓴 수업 기록으로 일간 알림톡을 미리 만들어 둬요 (2:10반 4시, 3:10반 5시, 4:10반 6시, 5:10반 6:45, 이후 7:20). 쉼표로 구분'),
    h('div', { class: 'grid2' }, field('미리보기 만드는 시간', time('preview'), '이 시간에 그날 기록으로 메시지를 만들어요'), field('자동 발송 시간', time('send'), '그 전까지 문구를 고치거나 체크를 풀 수 있어요')),
    h('div', { class: 'stack mt' }, sw('auto_send', '일간 리포트 자동 발송 (체크된 메시지만)')),
    h('div', { class: 'sec-title' }, '미제출 알림'),
    h('div', { class: 'stack' }, sw('missing_on', '미제출 알림 미리보기 만들기'), sw('missing_auto', '미제출 알림도 자동 발송'),
      h('select', { class: 'input', style: { maxWidth: '260px' }, onchange: (e) => { s.missing_target = e.target.value; save(); } }, [['missing', '대상: 미제출만'], ['missing+partial', '대상: 미제출 + 미흡']].map(([v, l]) => h('option', { value: v, selected: s.missing_target === v }, l)))),
    h('div', { class: 'sec-title' }, '숙제 누적 5회 알림'),
    h('div', { class: 'stack' }, sw('hw5_on', '숙제 미제출·미흡 5회가 된 학생 미리보기 만들기'), sw('hw5_auto', '숙제 5회 알림도 자동 발송'),
      h('div', { class: 'tiny muted' }, '지난 알림을 보낸 뒤부터 미제출·미흡을 세요. 5회가 된 날 저녁 미리보기에 들어가고, 보내면 다시 0회부터 세요.')),
    h('div', { class: 'sec-title' }, '주간 · 월간 리포트'),
    h('div', { class: 'stack' }, sw('weekly_on', '주간 리포트 미리보기 만들기'),
      h('div', { class: 'row' }, h('span', { class: 'small' }, '요일'), h('select', { class: 'input', style: { width: 'auto' }, onchange: (e) => { s.weekly_day = Number(e.target.value); save(); } }, [1, 2, 3, 4, 5, 6, 0].map((d) => h('option', { value: d, selected: Number(s.weekly_day) === d }, `${DOW_KO[d]}요일`)))),
      sw('weekly_exclude_today', '기준일 당일 수업은 빼기 (일간 리포트로 따로 나가니까)'),
      sw('weekly_auto', '주간 리포트 자동 발송 (끄면 직접 골라서 보내기)'),
      sw('monthly_on', '월간 리포트 미리보기 만들기 (매달 말일)'),
      sw('monthly_auto', '월간 리포트 자동 발송 (끄면 직접 골라서 보내기)')));
}

// ───────── 출결 즉시 알림 ─────────
function secAtt() {
  const a = A.settings.att_alerts;
  const sw = (key, label) => h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: !!a[key], onchange: (e) => { a[key] = e.target.checked; setSetting('att_alerts', { ...a }); } }), label);
  const ta = h('textarea', { class: 'input', rows: 3, value: A.settings.sms_templates.att, oninput: () => setSetting('sms_templates', { ...A.settings.sms_templates, att: ta.value }) });
  return section('att', '출결 즉시 알림',
    h('div', { class: 'note small' }, '출결은 저녁 일간 리포트에 함께 들어가서 기본으로 모두 꺼져 있어요. 켜면 오늘 날짜에만, 학생당 하루 한 번만 나가요 (실수로 바꿔도 다시 나가지 않아요). 사유를 고른 학생에게는 나가지 않아요.'),
    h('div', { class: 'stack mt' }, sw('arrive', '등원(출석) 알림'), sw('late', '지각 알림'), sw('absent', '결석 알림')),
    ((A.settings.kakao || {}).templates || []).some((t) => t.kind === 'att' && (/지각/.test(t.text || '') || /ZwKp9zYN$/.test(t.templateId || ''))) ? h('div', { class: 'note bad small mt' }, h('b', null, '확인 필요: '), '발송 방식의 "출결 즉시 알림" 칸에 지각 안내 템플릿이 들어 있어요. 이대로면 출석한 아이도 지각 안내를 받게 돼서, 등원·결석 알림은 보내지 않도록 막아 두었어요. 지각 템플릿은 "지각 즉시 알림" 칸에 넣고, "출결 즉시 알림" 칸은 비우거나 출결용 템플릿으로 바꿔 주세요.') : null,
    h('div', { class: 'note small mt' }, h('b', null, '지각 알림: '), '발송 방식에 "지각 즉시 알림" 템플릿을 넣으면, 반의 수업 시간과 선생님이 "지각"을 누른 시각으로 수업 시작·등원 시각·지각 분을 채워서 보내요. 학생이 도착했을 때 "지각"을 눌러 주세요. 반 수업 시간은 "16:00"처럼 적어 두세요.'),
    h('div', { class: 'mt' }, field('알림 문구', ta, '{학원} {학생명} {날짜} {출석} 칸을 쓸 수 있어요')));
}

// ───────── 학습 평가 항목 ─────────
function secEvalItems() {
  const e = A.settings.eval = { items: [], byClass: {}, ...A.settings.eval };
  const save = () => setSetting('eval', { items: e.items, byClass: e.byClass });
  const box = h('div');
  let cls = '';
  function draw() {
    const use = cls ? new Set(e.byClass[cls] || []) : null;
    const row = (it) => {
      const name = h('input', { class: 'input', value: it.name, style: { flex: 1, minWidth: '120px' }, oninput: () => { it.name = name.value; save(); } });
      if (cls) {
        const on = !use.size || use.has(it.id);
        return h('label', { class: 'check', style: { display: 'flex', gap: '8px', padding: '4px 0' } },
          h('input', { type: 'checkbox', checked: on, onchange: (ev) => {
            let ids = use.size ? [...use] : e.items.map((x) => x.id);
            ids = ev.target.checked ? [...new Set([...ids, it.id])] : ids.filter((x) => x !== it.id);
            if (ids.length === e.items.length) delete e.byClass[cls]; else e.byClass[cls] = ids;
            save(); draw();
          } }), it.name);
      }
      return h('div', { class: 'row nowrap', style: { padding: '3px 0' } }, name,
        h('select', { class: 'input', style: { width: 'auto' }, onchange: (ev) => { it.group = ev.target.value; save(); } },
          h('option', { value: 'area', selected: it.group !== 'attitude' }, '영역'), h('option', { value: 'attitude', selected: it.group === 'attitude' }, '태도')),
        h('button', { class: 'icon-btn', 'aria-label': '항목 지우기', onclick: async () => {
          if (!(await confirmBox('항목을 지울까요?', `"${it.name}" 항목을 지워요. 이미 저장된 평가 기록은 남지만 리포트에서는 빠져요.`, '지우기', true))) return;
          e.items = e.items.filter((x) => x !== it); for (const k of Object.keys(e.byClass)) e.byClass[k] = e.byClass[k].filter((x) => x !== it.id); save(); draw();
        } }, icon('trash')));
    };
    const groups = [['area', '영역별 학습'], ['attitude', '학습 태도']];
    box.replaceChildren(
      h('div', { class: 'row' }, h('span', { class: 'small' }, '보기'),
        h('select', { class: 'input', style: { width: 'auto' }, onchange: (ev) => { cls = ev.target.value; draw(); } },
          h('option', { value: '' }, '전체 항목 (이름 고치기·추가·삭제)'), ...A.classes.map((c) => h('option', { value: String(c.id), selected: cls === String(c.id) }, `${c.name} 반에서 쓸 항목`)))),
      cls ? h('div', { class: 'tiny muted mt-s' }, '체크한 항목만 이 반의 학습 평가 화면에 나와요. 모두 체크하면 전체 항목을 써요.') : null,
      ...groups.map(([g, label]) => h('div', { class: 'mt' }, h('div', { class: 'small', style: { fontWeight: 650 } }, label), ...e.items.filter((x) => (x.group === 'attitude' ? 'attitude' : 'area') === g).map(row))),
      cls ? null : h('button', { class: 'btn small mt', onclick: () => { e.items.push({ id: 'n' + Date.now().toString(36), name: '새 항목', group: 'area' }); save(); draw(); } }, icon('plus'), '항목 추가'));
  }
  draw();
  return section('evalitems', '학습 평가 항목',
    h('div', { class: 'note small' }, '선생님이 "학습 평가" 화면에서 누르는 항목이에요. 8가지 버튼(매우 잘함 ~ 진도 보류)은 고정이고, 항목은 자유롭게 바꿀 수 있어요.'), box);
}

// ───────── PAMUS 문장 은행 ─────────
function secPamus() {
  const box = h('div', null, h('div', { class: 'tiny muted' }, '불러오는 중…'));
  let chips = [], dom = '';
  const COLS = [['label', '관찰 칩 (선생님이 누름)', 1], ['diagnosis', '리포트 진단 문장', 2], ['remedy', '학원 보완 문장', 2], ['home', '가정 부탁 문장', 2]];
  async function load() {
    try { chips = (await api('/api/admin/pamus-chips')).chips; } catch (e) { box.replaceChildren(h('div', { class: 'note bad' }, e.message)); return; }
    if (!dom && chips.length) dom = chips[0].domain;
    draw();
  }
  function draw() {
    const doms = [...new Set(chips.map((c) => c.domain))];
    const list = chips.filter((c) => c.domain === dom);
    const card = (c) => {
      const key = `chip:${c.id}`;
      const save = () => outbox.put(key, '/api/admin/pamus-chip', { ...c }, 1000);
      const inp = (k, rows, ph) => { const el = h(rows > 1 ? 'textarea' : 'input', { class: 'input', rows: rows > 1 ? rows : undefined, value: c[k] || '', placeholder: ph, oninput: () => { c[k] = el.value; save(); } }); return el; };
      return h('div', { class: 'card card-pad mt-s', style: { opacity: c.active ? 1 : 0.55 } },
        h('div', { class: 'row' }, inp('part', 1, '세부 항목 (없으면 비움)'), inp('grade', 1, '등급 A~D (여러 개면 B,C,D) / 좋음·관리 필요'), inp('apply', 1, '적용 반'),
          h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: !!c.active, onchange: (e) => { c.active = e.target.checked ? 1 : 0; save(); draw(); } }), '사용'),
          h('button', { class: 'icon-btn', 'aria-label': '칩 지우기', onclick: async () => {
            if (!(await confirmBox('이 칩을 지울까요?', `"${c.label}" — 이미 기록한 평가는 리포트에 그대로 남아요. 잠시 안 쓰려면 "사용"만 끄세요.`, '지우기', true))) return;
            await api('/api/admin/pamus-chip', { id: c.id, delete: true }); chips = chips.filter((x) => x !== c); draw();
          } }, icon('trash'))),
        ...COLS.map(([k, label, rows]) => h('label', { class: 'field mt-s' }, h('span', { class: 'lbl' }, label), inp(k, rows))));
    };
    box.replaceChildren(
      h('div', { class: 'chips' }, doms.map((d) => h('button', { class: 'chip-btn' + (d === dom ? ' on' : ''), onclick: () => { dom = d; draw(); } }, `${d} (${chips.filter((c) => c.domain === d).length})`))),
      ...list.map(card),
      h('button', { class: 'btn small mt', onclick: async () => {
        const nc = { domain: dom || 'Vocabulary', part: '', grade: 'B', label: '새 관찰 칩', diagnosis: '', remedy: '', apply: list[0] ? list[0].apply : '전 반', home: '', active: 1 };
        try { const r = await api('/api/admin/pamus-chip', nc); chips.push({ ...nc, id: r.id }); draw(); } catch (e) { toast(e.message, true); }
      } }, icon('plus'), `${dom} 칩 추가`));
  }
  load();
  return section('pamus', 'PAMUS 문장 은행',
    h('div', { class: 'note small' }, '선생님이 "학습 평가"에서 A~D를 누르면 뜨는 관찰 칩과, 성장 리포트에 그대로 들어가는 문장이에요. 고치면 1초 뒤 자동 저장되고, 다음에 만드는 리포트부터 바뀐 문장이 들어가요. 적용 반: 전 반 / 파닉스 제외 전 반 / 파머스 스텔라 / 예비중등·리딩 중심 / 예비중등 / 파닉스 / 영어홀릭 Achievement'), box);
}

// ───────── 주간 성장 리포트 ─────────
function secGrowth() {
  const g = A.settings.growth = { on: true, day: 6, pre: '23:00', gen: '00:00', send: '12:00', auto: true, model: '@cf/google/gemma-4-26b-a4b-it', per_tick: 3, brand: 'PAMUS ENGLISH', weeks: 2, anchor: '2026-12-12', ...A.settings.growth };
  const save = () => { setSetting('growth', { ...g }); S.meta.growth = { ...g }; };
  const sw = (key, label) => h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: !!g[key], onchange: (ev) => { g[key] = ev.target.checked; save(); } }), label);
  const time = (key) => h('input', { class: 'input', type: 'time', value: g[key], step: 600, onchange: (ev) => { g[key] = ev.target.value; save(); } });
  const MODELS = [['@cf/google/gemma-4-26b-a4b-it', 'Gemma 4 26B (추천 · 무료 사용량 안에서 가장 많이)'], ['@cf/meta/llama-3.3-70b-instruct-fp8-fast', 'Llama 3.3 70B (무료 사용량을 빨리 씀)'], ['@cf/qwen/qwen3-30b-a3b-fp8', 'Qwen3 30B']];
  return section('growth', '주간 성장 리포트 (AI)',
    A.ai ? h('div', { class: 'note ok small' }, 'Cloudflare Workers AI가 연결되어 있어요. 무료 사용량(하루 1만 뉴런) 안에서 써요.')
      : h('div', { class: 'note warn small' }, 'Workers AI가 아직 연결되지 않았어요. 새 버전이 배포되면 자동으로 연결돼요. 그 전까지는 AI 없이 기록만으로 정리하고 "AI 미사용"으로 표시해요.'),
    h('div', { class: 'stack mt' }, h('div', null, sw('on', '매주 성장 리포트 만들기')), h('div', null, sw('auto', '발송 시간에 "승인된" 리포트만 자동 발송'))),
    h('div', { class: 'grid2 mt' },
      field('보내는 주기', h('select', { class: 'input', onchange: (ev) => { g.weeks = Number(ev.target.value); save(); } }, [[2, '2주마다 (2주 기록을 모아서)'], [1, '매주']].map(([v, l]) => h('option', { value: v, selected: Number(g.weeks) === v }, l))), '2주마다면 아래 기준일과 짝이 맞는 토요일에 보내요'),
      field('2주마다 기준 발송일', h('input', { class: 'input', type: 'date', value: g.anchor, onchange: (ev) => { g.anchor = ev.target.value; save(); } }), '이 날짜부터 2주 간격으로 보내요 (예: 12/12 → 12/26, 1/9 …, 각각 직전 2주 월~금)'),
      field('만드는 요일', h('select', { class: 'input', onchange: (ev) => { g.day = Number(ev.target.value); save(); } }, [6, 0, 5].map((d) => h('option', { value: d, selected: Number(g.day) === d }, `${DOW_KO[d]}요일`))), '월~금 기록을 모아요'),
      field('전날(금요일) 밤 미리 쓰기 시작', time('pre'), '23:00 = 금요일 밤 11시부터 만들고 써요 (비우면 아래 시간에 시작)'),
      field('리포트 만들고 쓰기 시작', time('gen'), '전날 밤에 시작하지 않을 때만 써요. 00:00 = 토요일 0시'),
      field('승인된 리포트 발송 시간', time('send'), '승인(체크)한 리포트만 나가요'),
      field('리포트 맨 위 영문 이름', h('input', { class: 'input', value: g.brand, oninput: (ev) => { g.brand = ev.target.value; save(); } }))),
    (() => {
      const auto = !Array.isArray(g.skip_classes);
      const isMid = (c) => /중\s*[1-3]|중등|중학/.test(String(c.name || ''));
      const sel = new Set(auto ? A.classes.filter(isMid).map((c) => c.id) : g.skip_classes.map(Number));
      return field('2주·1주 성장 리포트에서 뺄 반', h('div', { class: 'row', style: { flexWrap: 'wrap', gap: '6px 14px' } },
        ...A.classes.map((c) => h('label', { class: 'small' }, h('input', { type: 'checkbox', checked: sel.has(c.id), onchange: (ev) => {
          if (ev.target.checked) sel.add(c.id); else sel.delete(c.id); g.skip_classes = [...sel]; save(); } }), ' ', c.name))),
        auto ? '아직 고르지 않아서, 이름에 "중1·중2·중3·중등·중학"이 들어간 반을 빼고 있어요. 체크를 바꾸면 그대로 저장돼요.' : '체크한 반 학생은 2주·1주 성장 리포트를 만들지 않아요 (월간·분기 리포트는 그대로).');
    })(),
    h('div', { class: 'grid2 mt' },
      field('AI 모델', h('select', { class: 'input', onchange: (ev) => { g.model = ev.target.value; save(); } }, MODELS.map(([v, l]) => h('option', { value: v, selected: g.model === v }, l)))),
      field('10분마다 쓰는 학생 수', h('input', { class: 'input', type: 'number', min: 1, max: 10, value: g.per_tick, oninput: (ev) => { g.per_tick = Number(ev.target.value) || 4; save(); } }), '무료 사용량을 넘으면 그날은 기록만으로 정리돼요')),
    h('div', { class: 'note small mt' }, '학부모님께는 알림톡으로 요약과 "리포트 보기" 버튼이 가요. 발송 방식에서 "주간 성장 리포트" 템플릿을 등록하고, 버튼 링크 주소에 ', h('code', null, `${location.origin}/r/#{리포트코드}`), '를 넣어 주세요.'));
}

// ───────── 사진·영상 ─────────
function secMedia() {
  return section('media', '사진·영상 저장소 (Cloudflare R2)',
    A.r2 ? h('div', { class: 'note ok' }, '연결되어 있어요. 올린 사진·영상은 30일 뒤 자동으로 지워져요.')
      : h('div', { class: 'stack' }, h('div', { class: 'note warn' }, '아직 R2가 연결되지 않았어요. 아래 순서대로 한 번만 켜 주세요.'),
        h('ol', { class: 'steps' },
          h('li', null, 'Cloudflare 왼쪽 메뉴 ', h('b', null, 'R2 Object Storage'), ' → ', h('b', null, 'Purchase R2 Plan'), ' (무료 10GB, 결제 수단 등록만 필요)'),
          h('li', null, h('b', null, 'Create bucket'), ' → 이름에 ', h('code', null, 'class-manager-media'), ' 그대로 → Create'),
          h('li', null, 'GitHub에 다시 올리면(또는 Cloudflare에서 다시 배포하면) 자동으로 연결돼요.'))));
}

// ───────── 기록 내려받기 ─────────
function secExport() {
  const from = h('input', { class: 'input', type: 'date', value: addDays(kstToday(), -30) });
  const to = h('input', { class: 'input', type: 'date', value: kstToday() });
  return section('export', '수업 기록 내려받기',
    h('p', { class: 'small muted', style: { margin: '0 0 8px' } }, '날짜 · 반 · 학생 · 출결 · 숙제 · 진도 · 한마디를 CSV 파일로 받아요. 엑셀이나 구글 시트(파일 → 가져오기)에서 바로 열려요.'),
    h('div', { class: 'grid3' }, field('시작', from), field('끝', to), h('div', { class: 'field' }, h('span', { class: 'lbl' }, ' '), h('button', { class: 'btn primary block', onclick: () => { location.href = `/api/export.csv?from=${from.value}&to=${to.value}`; } }, '내려받기'))));
}
