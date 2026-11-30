// PAMUS 평가: 영역별 A~D + 관찰 칩(문장 은행) + 한 줄 메모, 학습 태도, 월 1회 학습 성향
// 리포트 문장은 원장님이 만든 문장 은행의 문장을 그대로 써요 (AI가 사실을 지어내지 않게)
import { all, first, run } from './db.js';
import { kstNow, dateShort } from './util.js';
import { PAMUS_SEED } from './pamus-seed.js';

export const PAMUS_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS pamus_chips (id INTEGER PRIMARY KEY AUTOINCREMENT, domain TEXT, part TEXT DEFAULT '', grade TEXT, label TEXT, diagnosis TEXT DEFAULT '', remedy TEXT DEFAULT '', apply TEXT DEFAULT '', home TEXT DEFAULT '', active INTEGER DEFAULT 1, sort INTEGER DEFAULT 0, updated_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS pamus_grades (date TEXT, student_id INTEGER, area TEXT, grade TEXT, chips TEXT DEFAULT '[]', memo TEXT DEFAULT '', book TEXT DEFAULT '', teacher_id INTEGER, updated_at TEXT, PRIMARY KEY(date, student_id, area))`,
  `CREATE TABLE IF NOT EXISTS pamus_days (date TEXT, class_id INTEGER, areas TEXT, updated_at TEXT, PRIMARY KEY(date, class_id))`,
  `CREATE TABLE IF NOT EXISTS pamus_styles (month TEXT, student_id INTEGER, fields TEXT, teacher_id INTEGER, updated_at TEXT, PRIMARY KEY(month, student_id))`,
];
export const PAMUS_MIGRATIONS = ["ALTER TABLE classes ADD COLUMN pamus_track TEXT DEFAULT 'stella'", "ALTER TABLE classes ADD COLUMN pamus_age TEXT DEFAULT ''"];

/** 학년대: 가정 부탁 문장을 아이 나이에 맞게 */
export const AGES = [['low', '초등 저학년 (1~4학년)'], ['high', '초등 고학년 (5~6학년)'], ['middle', '중등']];
const AGE_IDS = new Set(AGES.map(([k]) => k));
export function ageOf(age, track) {
  if (AGE_IDS.has(age)) return age;
  return track === 'pre_middle' ? 'middle' : track === 'reading' ? 'high' : 'low';
}
/** 초등 고학년·중등: "따라 말해 봐" 대신 생각을 끌어내는 엄마의 한마디 (원장님 문구) */
const HOME_ASK = {
  recall: { tail: '오늘 수업을 스스로 떠올려 보는 것만으로도 좋은 복습이 된답니다.', qs: ['오늘 영어 시간에 가장 기억에 남는 표현이 뭐야?', '오늘 배운 표현 중 엄마한테 써먹어 볼 만한 게 있을까?', '오늘 배운 문장 하나를 영어로 설명해 줄 수 있어?'] },
  think: { tail: '영어로 생각을 꺼내 보는 연습이 말하기와 쓰기 실력을 함께 키우지요.', qs: ['오늘 있었던 일 중 하나를 영어로 표현해 볼래?', '네가 좋아하는 것을 영어로 세 문장 정도 설명해 줄래?', '만약 외국인 친구를 만난다면 오늘 배운 표현을 어떻게 활용할 수 있을까?'] },
  life: { tail: '배운 영어를 생활에서 써 볼 때 가장 오래 기억에 남는답니다.', qs: ['엄마에게 오늘 배운 영어 표현으로 질문 하나 해 봐.', '이 상황에서는 영어로 어떻게 말하면 좋을까?', '오늘 배운 표현을 활용해서 엄마와 영어로 1분만 대화해 볼까?'] },
  self: { tail: '헷갈리는 부분을 스스로 짚어 보는 것이 자기주도 학습의 시작이지요.', qs: ['오늘 배운 것 중 아직 헷갈리는 부분은 뭐야?', '어제 배운 표현과 오늘 배운 표현의 차이를 설명해 줄래?', '오늘 배운 영어 중 내일도 기억하고 싶은 문장은 뭐야?'] },
};
/** 학년 상관없이 먼저: 공부 내용 점검보다 숙제 습관·버티는 힘·격려 (원장님 방침) */
const HABIT = [
  '숙제는 매일 정해진 시간에 책상에 앉아 하도록 챙겨 주세요. 꾸준한 습관이 실력보다 먼저랍니다.',
  '"오늘 숙제 끝났어?" 한마디로 끝까지 했는지만 확인해 주세요. 끝까지 해내는 경험이 쌓이면 스스로 하게 되지요.',
  '힘든 날에도 숙제를 미루지 않고 끝까지 해 보도록 응원해 주세요. 참고 해낸 하루하루가 쌓여 실력이 된답니다.',
  '영어는 하루 10분이라도 매일 하는 것이 가장 중요하답니다. 학원 오기 전 숙제와 단어를 챙겼는지 함께 봐 주세요.',
];
const CHEER = [
  '"힘들어도 조금만 참자, 잘하고 있어!" 이 한마디가 아이에게 가장 큰 힘이 된답니다.',
  '점수보다 끝까지 해낸 노력을 먼저 칭찬해 주세요. 인정받은 노력이 다음 도전의 힘이 되지요.',
  '영어 공부하느라 애쓰는 모습을 꼭 알아봐 주세요. "열심히 하는 거 엄마가 다 알아" 한마디면 충분하답니다.',
  '틀리는 것도 배우는 과정이라고 말해 주세요. 실수를 두려워하지 않을 때 영어가 더 빨리 늘지요.',
];
function askCats(domain, grade) {
  if (grade === 'A' || grade === '좋음') return ['think', 'life'];
  if (domain === 'Speaking') return ['life', 'recall'];
  if (domain === 'Writing' || domain === 'Achievement Test' || domain === '수행평가') return ['think', 'self'];
  return ['self', 'recall'];
}
function seedOf(s) { let n = 0; for (const ch of String(s)) n = (n * 31 + ch.charCodeAt(0)) >>> 0; return n; }
function askSentences(areas, seed) {
  const cats = [];
  for (const a of areas) for (const c of askCats(a.domain, a.grade)) if (!cats.includes(c)) cats.push(c);
  if (!cats.length) cats.push('recall', 'think');
  return cats.slice(0, 2).map((c, i) => { const H = HOME_ASK[c]; const q = H.qs[(seed + i * 7) % H.qs.length]; return `${c === 'life' ? '식사하거나 함께 장을 볼 때처럼 생활 속 한 장면에서' : '집에서'} "${q}" 하고 한마디만 건네 주세요. ${H.tail}`; });
}
export const AGE_HOME_HINT = { high: '초등 고학년(5~6학년)입니다. home_tips는 "따라 말해 보게 하세요" 같은 어린아이용 부탁 대신, 엄마가 생각을 묻는 한마디(예: "오늘 배운 것 중 아직 헷갈리는 부분은 뭐야?")로 씁니다.', middle: '중학생입니다. home_tips는 어린아이용 부탁 대신, 스스로 정리하고 설명해 보게 하는 질문 한마디로 씁니다.', low: '' };

export const TRACKS = [
  ['stella', '파머스 스텔라 (프리·실버스텔라)'],
  ['reading', '리딩 중심'],
  ['pre_middle', '예비중등'],
  ['phonics', '파닉스'],
];
const TRACK_IDS = new Set(TRACKS.map(([k]) => k));
export const ATTITUDE = '학습 태도';
export const ATT_GRADES = ['좋음', '보통', '관리 필요'];
export const GRADES = ['A', 'B', 'C', 'D'];
export const PARENT_LABEL = { A: '스스로 해요', B: '거의 해요', C: '연습 중', D: '다시 배우는 중' };
const RANK = { A: 4, B: 3, C: 2, D: 1 };

/** 월 1회 학습 성향 (선택형) — 고른 것은 리포트에 관찰+지도 문장으로 들어가요 */
export const STYLE_ITEMS = [
  ['solve', '풀이 스타일', [
    ['꼼꼼히 확인하며 푼다', '문제를 꼼꼼히 확인하며 푸는 편이라 정확도가 높습니다.'],
    ['빠르게 풀고 실수가 있다', '문제를 빠르게 푸는 편이라, 마지막에 한 번 더 확인하는 습관을 함께 들이고 있습니다.']]],
  ['unknown', '모를 때', [
    ['바로 질문한다', '모르는 부분은 바로 질문하는 모습이 자주 보입니다.'],
    ['혼자 오래 고민한다', '모르는 부분을 혼자 오래 고민하는 모습이 자주 보여, 수업에서 먼저 질문할 기회를 만들어 주고 있습니다.'],
    ['넘어가려 한다', '모르는 부분을 그냥 넘어가려 할 때가 있어, 함께 짚고 넘어가도록 챙기고 있습니다.']]],
  ['practice', '잘 맞는 연습', [
    ['소리 내어 말하기', '소리 내어 말하며 익힐 때 가장 잘 기억합니다.'],
    ['눈으로 읽기', '눈으로 읽으며 정리할 때 가장 잘 이해합니다.'],
    ['쓰면서 외우기', '직접 쓰면서 외울 때 가장 오래 기억합니다.']]],
  ['mistake', '주된 실수', [
    ['알지만 실수', '아는 내용에서 나오는 작은 실수가 많아, 스스로 점검하는 습관을 들이고 있습니다.'],
    ['개념 혼동', '비슷한 개념을 헷갈리는 경우가 있어, 개념을 나란히 비교하며 정리하고 있습니다.'],
    ['철자·어순', '철자와 어순에서 실수가 주로 나와, 쓴 문장을 다시 읽어 보게 하고 있습니다.']]],
  ['motive', '힘이 나는 요인', [
    ['칭찬·보상', '칭찬과 작은 보상에 힘을 얻는 편입니다.'],
    ['친구와 경쟁', '친구와 함께 겨룰 때 더 힘을 내는 편입니다.'],
    ['스스로 해내는 성취감', '스스로 해냈을 때의 성취감에 큰 힘을 얻습니다.']]],
  ['question', '하브루타 질문 수준', [
    ['아직 질문을 어려워함', '아직 질문 만들기를 어려워해, 짝 하브루타로 질문할 기회를 늘리고 있습니다.'],
    ['내용 확인 질문', '배운 내용을 확인하는 질문을 스스로 만들 수 있습니다.'],
    ['왜·어떻게 질문', '‘왜’, ‘어떻게’를 묻는 깊이 있는 질문을 스스로 만듭니다.']]],
];

export function applies(apply, track) {
  const a = String(apply || '').trim();
  if (!a || a === '전 반') return true;
  if (/파닉스\s*제외/.test(a)) return track !== 'phonics';
  if (/achievement|영어홀릭/i.test(a)) return track !== 'phonics';
  const hits = [];
  if (/예비중등/.test(a)) hits.push('pre_middle');
  if (/리딩/.test(a)) hits.push('reading');
  if (/스텔라/.test(a)) hits.push('stella');
  if (/파닉스/.test(a)) hits.push('phonics');
  return hits.length ? hits.includes(track) : true;
}
export const areaKey = (c) => (c.part ? `${c.domain}|${c.part}` : c.domain);
export const areaLabel = (key) => String(key).replace('|', ' · ');

/** 처음 한 번: 테이블 + 문장 은행 넣기, 시험 이름 Vocabulary·Unit·Final + 재시험 70% */
export async function pamusOnce(env) {
  for (const sql of PAMUS_SCHEMA) await env.DB.prepare(sql).run();
  for (const sql of PAMUS_MIGRATIONS) { try { await env.DB.prepare(sql).run(); } catch { /* 이미 있음 */ } }
  const seeded = await env.DB.prepare("SELECT v FROM settings WHERE k = 'pamus_seed_v1'").first();
  if (!seeded) {
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM pamus_chips').first();
    if (!n || !n.n) {
      const stamp = kstNow().stamp;
      const stmts = PAMUS_SEED.map((r, i) => env.DB.prepare('INSERT INTO pamus_chips (domain, part, grade, label, diagnosis, remedy, apply, home, active, sort, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)')
        .bind(r[0], r[1] || '', r[2], r[3], r[4] || '', r[5] || '', r[6] || '', r[7] || '', (i + 1) * 10, stamp));
      for (let i = 0; i < stmts.length; i += 50) await env.DB.batch(stmts.slice(i, i + 50));
    }
    await env.DB.prepare("INSERT INTO settings (k, v) VALUES ('pamus_seed_v1', '1') ON CONFLICT(k) DO NOTHING").run();
  }
  const renamed = await env.DB.prepare("SELECT v FROM settings WHERE k = 'test_names_v1'").first();
  if (!renamed) {
    const MAP = { Voca: 'Vocabulary', Weekly: 'Unit', Monthly: 'Final' };
    const row = await env.DB.prepare("SELECT v FROM settings WHERE k = 'tests'").first();
    const t = row ? JSON.parse(row.v || '{}') : {};
    const kinds = (Array.isArray(t.kinds) && t.kinds.length ? t.kinds : ['Voca', 'Weekly', 'Monthly']).map((k) => MAP[k] || k);
    const next = { ...t, kinds: [...new Set(kinds)], pass: 70 };
    await env.DB.prepare("INSERT INTO settings (k, v) VALUES ('tests', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(JSON.stringify(next)).run();
    for (const [a, b] of Object.entries(MAP)) await env.DB.prepare('UPDATE OR IGNORE tests SET kind = ? WHERE kind = ?').bind(b, a).run();
    await env.DB.prepare("INSERT INTO settings (k, v) VALUES ('test_names_v1', '1') ON CONFLICT(k) DO NOTHING").run();
  }
}

export async function loadChips(env, { activeOnly = true } = {}) {
  return all(env, `SELECT * FROM pamus_chips ${activeOnly ? 'WHERE active = 1' : ''} ORDER BY sort, id`);
}

/** 트랙에 맞는 평가 영역 목록 */
export function areasFor(chips, track) {
  const out = new Map();
  for (const c of chips) {
    if (!applies(c.apply, track)) continue;
    const key = areaKey(c);
    if (!out.has(key)) out.set(key, { key, domain: c.domain, part: c.part || '', label: areaLabel(key), attitude: c.domain === ATTITUDE, grades: c.domain === ATTITUDE ? ATT_GRADES : GRADES });
  }
  return [...out.values()];
}

// ───────── 평가 화면 (하루치) ─────────
export async function pamusDay(env, classId, date, studentIds) {
  const cls = await first(env, 'SELECT id, pamus_track, pamus_age FROM classes WHERE id = ?', Number(classId));
  const track = TRACK_IDS.has(cls && cls.pamus_track) ? cls.pamus_track : 'stella';
  const age = ageOf(cls && cls.pamus_age, track);
  const ids = JSON.stringify(studentIds);
  const month = String(date).slice(0, 7);
  const [chips, grades, dayRow, prevDay, styles] = await Promise.all([
    loadChips(env),
    all(env, 'SELECT student_id, area, grade, chips, memo FROM pamus_grades WHERE date = ? AND student_id IN (SELECT value FROM json_each(?))', date, ids),
    first(env, 'SELECT areas FROM pamus_days WHERE date = ? AND class_id = ?', date, Number(classId)),
    first(env, 'SELECT areas FROM pamus_days WHERE date < ? AND class_id = ? ORDER BY date DESC LIMIT 1', date, Number(classId)),
    all(env, 'SELECT student_id, fields FROM pamus_styles WHERE month = ? AND student_id IN (SELECT value FROM json_each(?))', month, ids),
  ]);
  const g = {};
  for (const r of grades) { let ch = []; try { ch = JSON.parse(r.chips || '[]'); } catch { /* */ } (g[r.student_id] ||= {})[r.area] = { grade: r.grade || '', chips: ch, memo: r.memo || '' }; }
  const st = {};
  for (const r of styles) { try { st[r.student_id] = JSON.parse(r.fields || '{}'); } catch { /* */ } }
  const parse = (row) => { try { return row ? JSON.parse(row.areas) : null; } catch { return null; } };
  const valid = (list) => (list || []).filter((k) => typeof k === 'string');
  return {
    track, tracks: TRACKS, age, ages: AGES, month,
    areas: areasFor(chips, track),
    chips: chips.filter((c) => applies(c.apply, track)).map((c) => ({ id: c.id, area: areaKey(c), grade: c.grade, label: c.label })),
    selected: parse(dayRow) ? valid(parse(dayRow)) : null, suggested: valid(parse(prevDay)),
    grades: g, styles: st, styleItems: STYLE_ITEMS.map(([k, label, opts]) => ({ key: k, label, options: opts.map((o) => o[0]) })),
    parentLabel: PARENT_LABEL,
  };
}

export async function savePamusGrades(env, me, date, studentId, map, book) {
  const stamp = kstNow().stamp;
  const stmts = [env.DB.prepare('DELETE FROM pamus_grades WHERE date = ? AND student_id = ?').bind(date, studentId)];
  for (const [area, v] of Object.entries(map || {})) {
    if (!v || typeof v !== 'object') continue;
    const grade = [...GRADES, ...ATT_GRADES].includes(v.grade) ? v.grade : '';
    const chips = (Array.isArray(v.chips) ? v.chips : []).map(Number).filter((x) => x > 0).slice(0, 12);
    const memo = String(v.memo || '').trim().slice(0, 300);
    if (!grade && !memo) continue;
    stmts.push(env.DB.prepare('INSERT INTO pamus_grades (date, student_id, area, grade, chips, memo, book, teacher_id, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(date, studentId, String(area).slice(0, 60), grade, JSON.stringify([...new Set(chips)]), memo, String(book || '').slice(0, 100), me.id || 0, stamp));
  }
  await env.DB.batch(stmts);
  return stamp;
}
export async function savePamusAreas(env, date, classId, areas) {
  await run(env, `INSERT INTO pamus_days (date, class_id, areas, updated_at) VALUES (?, ?, ?, ?)
    ON CONFLICT(date, class_id) DO UPDATE SET areas = excluded.areas, updated_at = excluded.updated_at`,
  date, Number(classId), JSON.stringify((areas || []).map(String).slice(0, 60)), kstNow().stamp);
}
export async function savePamusTrack(env, classId, track, age) {
  if (track != null) { if (!TRACK_IDS.has(track)) throw new Error('트랙이 올바르지 않아요'); await run(env, 'UPDATE classes SET pamus_track = ? WHERE id = ?', track, Number(classId)); }
  if (age != null) { if (!AGE_IDS.has(age)) throw new Error('학년이 올바르지 않아요'); await run(env, 'UPDATE classes SET pamus_age = ? WHERE id = ?', age, Number(classId)); }
}
export async function savePamusStyle(env, me, month, studentId, fields) {
  const clean = {};
  for (const [k, , opts] of STYLE_ITEMS) { const v = (fields || {})[k]; if (opts.some((o) => o[0] === v)) clean[k] = v; }
  await run(env, `INSERT INTO pamus_styles (month, student_id, fields, teacher_id, updated_at) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(month, student_id) DO UPDATE SET fields = excluded.fields, teacher_id = excluded.teacher_id, updated_at = excluded.updated_at`,
  month, studentId, JSON.stringify(clean), me.id || 0, kstNow().stamp);
  return clean;
}

// 문장 은행 관리 (원장)
export async function saveChip(env, b) {
  const stamp = kstNow().stamp;
  if (b.delete && b.id) { await run(env, 'DELETE FROM pamus_chips WHERE id = ?', Number(b.id)); return { ok: true }; }
  const vals = [String(b.domain || '').trim(), String(b.part || '').trim(), String(b.grade || '').trim(), String(b.label || '').trim(),
    String(b.diagnosis || '').trim(), String(b.remedy || '').trim(), String(b.apply || '').trim(), String(b.home || '').trim(), b.active === false || b.active === 0 ? 0 : 1];
  if (!vals[0] || !vals[2]) throw new Error('영역과 등급은 꼭 적어 주세요');
  if (b.id) { await run(env, 'UPDATE pamus_chips SET domain=?, part=?, grade=?, label=?, diagnosis=?, remedy=?, apply=?, home=?, active=?, updated_at=? WHERE id=?', ...vals, stamp, Number(b.id)); return { ok: true, id: Number(b.id) }; }
  const max = await first(env, 'SELECT MAX(sort) AS m FROM pamus_chips');
  const r = await run(env, 'INSERT INTO pamus_chips (domain, part, grade, label, diagnosis, remedy, apply, home, active, sort, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)', ...vals, ((max && max.m) || 0) + 10, stamp);
  return { ok: true, id: r.meta.last_row_id };
}

// ───────── 리포트용 사실 ─────────
export async function pamusRange(env, from, to) {
  const [grades, styles] = await Promise.all([
    all(env, 'SELECT * FROM pamus_grades WHERE date >= ? AND date <= ? ORDER BY date', from, to).catch(() => []),
    all(env, 'SELECT * FROM pamus_styles WHERE month >= ? AND month <= ? ORDER BY month', from.slice(0, 7), to.slice(0, 7)).catch(() => []),
  ]);
  const by = (rows) => { const m = new Map(); for (const r of rows) { if (!m.has(r.student_id)) m.set(r.student_id, []); m.get(r.student_id).push(r); } return m; };
  return { grades: by(grades), styles: by(styles) };
}

function topGrade(list) {
  const n = {};
  for (const g of list) n[g] = (n[g] || 0) + 1;
  let best = '', bn = 0;
  for (const g of list) if (n[g] >= bn) { best = g; bn = n[g]; } // 같으면 나중 기록
  return best;
}

/** 학생 한 명, 한 기간의 PAMUS 평가 → 리포트에 쓸 문장 (문장 은행 그대로) */
export function pamusFacts(rowsNow, rowsPrev, chipMap, styleRows, opts = {}) {
  if (!(rowsNow || []).length && !(styleRows || []).length) return null;
  const areas = new Map();
  for (const r of rowsNow || []) {
    if (!areas.has(r.area)) areas.set(r.area, { key: r.area, grades: [], chips: new Map(), memos: [] });
    const a = areas.get(r.area);
    if (r.grade) a.grades.push(r.grade);
    let ids = []; try { ids = JSON.parse(r.chips || '[]'); } catch { /* */ }
    for (const id of ids) { const c = chipMap.get(Number(id)); if (c) { const o = a.chips.get(c.id) || { ...c, n: 0 }; o.n++; a.chips.set(c.id, o); } }
    if (r.memo) a.memos.push({ date: r.date, text: r.memo });
  }
  const prev = new Map();
  for (const r of rowsPrev || []) { if (!r.grade) continue; if (!prev.has(r.area)) prev.set(r.area, []); prev.get(r.area).push(r.grade); }
  const skills = [], attitude = [];
  for (const a of areas.values()) {
    const grade = topGrade(a.grades);
    const isAtt = a.key.startsWith(ATTITUDE);
    const chips = [...a.chips.values()].map((c) => ({ label: c.label, grade: c.grade, diagnosis: c.diagnosis, remedy: c.remedy, home: c.home, n: c.n }));
    if (isAtt) {
      const care = a.grades.filter((g) => g === '관리 필요').length, good = a.grades.filter((g) => g === '좋음').length;
      attitude.push({ key: a.key, label: areaLabel(a.key).replace(`${ATTITUDE} · `, ''), good, care, normal: a.grades.length - care - good, chips, memos: a.memos });
      continue;
    }
    if (!grade && !a.memos.length) continue;
    const pg = prev.has(a.key) ? topGrade(prev.get(a.key)) : '';
    skills.push({ key: a.key, domain: a.key.split('|')[0], label: areaLabel(a.key), grade, parent: PARENT_LABEL[grade] || '', times: a.grades.length,
      prev: pg, up: !!(pg && grade && RANK[grade] > RANK[pg]), chips, memos: a.memos });
  }
  let style = null;
  const last = (styleRows || []).filter((r) => r.fields && r.fields !== '{}').pop();
  if (last) { try { const f = JSON.parse(last.fields); const lines = []; for (const [k, label, opts] of STYLE_ITEMS) { const o = opts.find((x) => x[0] === f[k]); if (o) lines.push({ item: label, pick: o[0], text: o[1] }); } if (lines.length) style = { month: last.month, lines }; } catch { /* */ } }
  if (!skills.length && !attitude.length && !style) return null;
  return { skills, attitude, style, age: opts.age || 'low', seed: seedOf(`${opts.seed || ''}`), hwRate: opts.hwRate ?? null };
}

/** 리포트 칸: 영역별 진단 / 학습 모습 / 학원 보완 / 가정 부탁 */
export function pamusSections(p) {
  if (!p) return null;
  const uniq = (arr) => [...new Set(arr.map((x) => String(x || '').trim()).filter(Boolean))];
  const diag = p.skills.map((s) => ({
    label: s.label, grade: s.grade, parent: s.parent, up: s.up, prev: s.prev,
    text: uniq([...s.chips.filter((c) => c.grade === s.grade).map((c) => c.diagnosis), ...s.chips.filter((c) => c.grade !== s.grade).map((c) => c.diagnosis)]).join(' '),
    memo: uniq(s.memos.map((m) => m.text.replace(/[.\s]+$/, ''))).join(' / '),
  }));
  const careAtt = p.attitude.filter((a) => a.care >= 2);
  const goodAtt = p.attitude.filter((a) => a.good > 0 && a.care < 2);
  const look = uniq([
    ...goodAtt.flatMap((a) => a.chips.filter((c) => c.grade === '좋음').map((c) => c.diagnosis)),
    ...careAtt.flatMap((a) => a.chips.filter((c) => c.grade === '관리 필요').map((c) => c.diagnosis)),
    ...p.attitude.flatMap((a) => a.memos.map((m) => m.text)),
    ...((p.style && p.style.lines) || []).map((l) => l.text),
  ]);
  const order = { D: 0, C: 1, B: 2, A: 4 };
  const ranked = [...p.skills].sort((a, b) => (order[a.grade] ?? 3) - (order[b.grade] ?? 3));
  const remedy = uniq([
    ...ranked.filter((s) => s.grade !== 'A').flatMap((s) => s.chips.filter((c) => c.grade === s.grade).map((c) => c.remedy)),
    ...careAtt.flatMap((a) => a.chips.filter((c) => c.grade === '관리 필요').map((c) => c.remedy)),
    ...ranked.filter((s) => s.grade === 'A').flatMap((s) => s.chips.filter((c) => c.grade === 'A').map((c) => c.remedy)),
  ]).slice(0, 6);
  const askAreas = [...ranked.map((s) => ({ domain: s.domain, grade: s.grade })), ...careAtt.map(() => ({ domain: ATTITUDE, grade: '관리 필요' }))];
  const seed = p.seed || 0;
  // 1) 생활습관·격려 한 문장: 숙제가 덜 됐거나 C·D·관리 필요가 있으면 숙제 습관, 아니면 격려
  const hwCare = (p.hwRate != null && p.hwRate < 100) || p.attitude.some((a) => a.key.endsWith('과제 수행') && a.care > 0);
  const weak = ranked.some((s) => s.grade === 'C' || s.grade === 'D') || careAtt.length > 0;
  const first = hwCare || weak ? HABIT[seed % HABIT.length] : CHEER[seed % CHEER.length];
  // 2) 학년에 맞는 한 문장: 저학년은 문장 은행, 고학년·중등은 생각을 묻는 한마디 (없으면 격려 한 줄 더)
  const second = p.age === 'high' || p.age === 'middle' ? askSentences(askAreas, seed)[0] : uniq([
    ...ranked.filter((s) => s.grade !== 'A').flatMap((s) => s.chips.filter((c) => c.grade === s.grade).map((c) => c.home)),
    ...careAtt.flatMap((a) => a.chips.filter((c) => c.grade === '관리 필요').map((c) => c.home)),
    ...ranked.filter((s) => s.grade === 'A').flatMap((s) => s.chips.map((c) => c.home)),
    ...goodAtt.flatMap((a) => a.chips.filter((c) => c.grade === '좋음').map((c) => c.home)),
  ])[0];
  const home = uniq([first, second || (hwCare || weak ? CHEER[(seed + 1) % CHEER.length] : HABIT[(seed + 1) % HABIT.length])]).slice(0, 2);
  return { diag, look, remedy, home };
}

export function pamusBrief(p) {
  const s = pamusSections(p);
  if (!s) return '';
  const L = ['PAMUS 영역 평가 (선생님이 고른 문장 은행 문장 — strengths·practice·academy_plan·home_tips는 이 문장과 메모에 있는 사실만 근거로, 새 사실을 지어내지 않습니다. 등급 글자(A~D)는 쓰지 않습니다):'];
  for (const d of s.diag) L.push(`- ${d.label}: ${d.parent || '평가'}${d.up ? ' (지난 기간보다 올라감)' : ''}${d.text ? ` — ${d.text}` : ''}${d.memo ? ` / 선생님 메모(가장 구체적인 근거): ${d.memo}` : ''}`);
  if (s.look.length) L.push(`학습 모습: ${s.look.join(' ')}`);
  if (s.remedy.length) L.push(`학원 보완 지도: ${s.remedy.join(' ')}`);
  if (s.home.length) L.push(`가정 부탁: ${s.home.join(' ')}`);
  return L.join('\n');
}

const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const GCOL = { A: '#d8f0c8', B: '#d8e8ff', C: '#fff1b8', D: '#ffe3cc' };
export function pamusDiagHtml(s) {
  if (!s || !s.diag.length) return '';
  return `<div class="pdiag">${s.diag.map((d) => `<div class="pd"><div class="pdh"><b>${esc(d.label)}</b>${d.grade ? `<span class="pg" style="background:${GCOL[d.grade] || '#eee'}">${esc(d.parent)}</span>` : ''}${d.up ? '<span class="pup">▲ 지난 기간보다 올랐어요</span>' : ''}</div>${d.text ? `<div class="pdt">${esc(d.text)}</div>` : ''}${d.memo ? `<div class="pdm">수업 관찰: ${esc(d.memo)}</div>` : ''}</div>`).join('')}
  <div class="plegend">스스로 해요 · 거의 해요 · 연습 중 · 다시 배우는 중 — 수업 중 선생님이 관찰한 단계예요.</div></div>`;
}
export const PAMUS_CSS = `.pdiag{display:grid;gap:8px}.pd{border:1px solid #efecf6;border-radius:12px;padding:10px 12px;background:#fff}.pdh{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px}.pdh b{font-size:14px}
.pg{font-size:12px;padding:2px 9px;border-radius:999px;font-weight:600}.pup{font-size:12px;color:#2f8f5b;font-weight:600}.pdt{font-size:14px}.plegend{font-size:12px;color:#8a8ea0;margin-top:4px}
.pdm{font-size:13px;color:#5b6bb5;margin-top:3px}.dnote{font-size:15px;line-height:1.7}`;

export function pamusText(s) {
  if (!s) return [];
  return s.diag.map((d) => `${d.label}${d.parent ? ` (${d.parent})` : ''}${d.text ? `: ${d.text}` : ''}${d.memo ? ` (수업 관찰: ${d.memo})` : ''}`);
}
export { dateShort };
