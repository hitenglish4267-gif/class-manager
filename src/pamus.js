// PAMUS 평가: 영역별 A~D + 관찰 칩(문장 은행) + 한 줄 메모, 학습 태도, 월 1회 학습 성향
// 리포트 문장은 원장님이 만든 문장 은행의 문장을 그대로 써요 (AI가 사실을 지어내지 않게)
import { all, first, run } from './db.js';
import { kstNow, dateShort } from './util.js';
import { PAMUS_SEED_V2 } from './pamus-seed2.js';
import { PAMUS_SEED_V3 } from './pamus-seed3.js';
import { PAMUS_SEED_V4 } from './pamus-seed4.js';
import { PAMUS_SEED_V5 } from './pamus-seed5.js';
import { PAMUS_SEED_V6 } from './pamus-seed6.js';
import { HOLIC_V2 } from './pamus-holic2.js';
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
function seedOf(s) { let n = 0; for (const ch of String(s)) n = (n * 31 + ch.charCodeAt(0)) >>> 0; return n % 100000; }
/** 기간마다 1씩 커지는 번호 → 같은 학생이라도 지난번과 다른 문장이 나와요 */
function periodIdx(from) { const t = Date.parse(`${from || '2026-01-01'}T00:00:00Z`); return Number.isFinite(t) ? Math.floor(t / (7 * 86400e3)) : 0; }
/** PAMUS 평가가 없어도 가정 부탁은 같은 방침으로 */
export function homeOf(facts, ps) {
  if (ps && ps.home && ps.home.length) return ps.home;
  const hw = facts.homework || {};
  const seed = seedOf(facts.student) + periodIdx(facts.period && facts.period.from);
  const vocaWeak = (facts.tests || []).some((t) => /voca|vocab|단어/i.test(t.kind) && (t.result === '재시험' || t.result === '준비 못 해 미응시'));
  return pickHome(facts.age, seed, { hwCare: hw.rate != null && hw.rate < 100, vocaWeak, weak: false });
}
/** 가정 부탁 (원장님 방침): 집에서는 배운 내용 떠올리기·학습 내용 점검을 시키지 않아요.
 *  숙제 점검 · 단어 암기 수시 확인 · 우리말 독서와 질문하는 습관 · 끝까지 포기하지 않는 마음공부 */
/** 초등 고학년(5~6)·중등반: 어린아이용 부탁 없이, 스스로 관리하는 힘·생각하는 힘·버티는 힘 */
export const HOME_POLICY_UPPER = {
  core: ['단어 암기와 숙제는 학년이 올라갈수록 더 중요한 기본기예요. 숙제를 끝냈는지, 단어를 외웠는지는 꼭 관심 가지고 확인해 주세요.',
    '숙제와 단어 암기만큼은 빠뜨리지 않도록 꾸준히 관심을 가져 주세요. 매일의 기본기가 쌓여야 독해와 문법도 단단해진답니다.',
    '스스로 하게 맡기시되, 숙제 완료와 단어 암기는 가끔이라도 꼭 확인해 주세요. 확인받는 경험이 꾸준함을 지켜 주지요.'],
  praise: ['학원에서 공부한 교재나 유인물을 가끔 함께 펼쳐 보시고, 해낸 분량과 노력을 알아봐 주세요. 인정받은 노력이 공부를 이어 가는 힘이 된답니다.',
    '아이가 가져온 교재와 프린트를 한 번씩 봐 주세요. 첨삭받은 부분까지 꼼꼼히 정리한 날에는 그 성실함을 꼭 칭찬해 주세요.',
    '공부한 책과 유인물을 보며 "요즘 이런 것까지 하는구나" 하고 관심을 보여 주세요. 내용 점검보다 노력을 알아주는 한마디가 더 큰 힘이 되지요.'],
  hw: ['숙제는 스스로 시간을 정해 끝내도록 맡겨 주시고, 다 했는지만 가볍게 확인해 주세요. 스스로 관리하는 힘이 앞으로의 공부를 지탱한답니다.',
    '학원 숙제를 언제 할지 아이가 직접 계획해 보게 해 주세요. 계획을 지켜 낸 경험이 자기주도 습관을 만들지요.',
    '숙제를 미루는 날이 생기면 꾸중보다 "언제 할 계획이야?" 하고 물어봐 주세요. 스스로 정하게 하는 것이 오래 가는 방법이랍니다.',
    '바쁜 날에도 숙제는 그날 끝내는 원칙을 함께 지켜 주세요. 작은 약속을 지키는 습관이 실력보다 먼저랍니다.',
    '숙제를 끝까지 해 온 날에는 그 성실함을 꼭 알아봐 주세요. 인정받은 꾸준함이 다음 공부의 힘이 되지요.'],
  voca: ['단어는 외웠는지 가끔 몇 개만 확인해 주세요. 짧은 확인이 꾸준한 암기 습관을 지켜 준답니다.',
    '단어 시험 전날에는 스스로 점검했는지만 물어봐 주세요. 확인받는다는 긴장감이 암기를 끝까지 하게 하지요.',
    '단어 암기는 하루 이틀이 아니라 매일의 습관이에요. 외울 시간을 하루 중 따로 정해 두도록 도와주세요.',
    '단어 시험이 아쉬운 날에도 다시 외우는 계획을 스스로 세우게 해 주세요. 그 과정이 공부하는 힘이 된답니다.'],
  read: ['영어는 학원에서 책임지고 가르칠게요. 집에서는 우리말 책과 신문을 꾸준히 읽게 해 주세요. 탄탄한 우리말 독해력이 결국 영어 독해의 그릇이 된답니다.',
    '읽은 책이나 기사에 대해 "너는 어떻게 생각해?" 하고 의견을 물어봐 주세요. 자기 생각을 말해 보는 연습이 사고력을 키우지요.',
    '뉴스나 사회 이야기를 함께 나누며 "왜 그럴까?"를 물어봐 주세요. 질문하고 따져 보는 습관이 깊이 있는 공부의 힘이 된답니다.',
    '하루 20~30분, 휴대폰을 내려놓고 책 읽는 시간을 지켜 주세요. 긴 글을 끝까지 읽는 힘이 모든 과목의 바탕이 되지요.',
    '궁금한 것이 생기면 스스로 찾아보고 가족에게 설명해 보게 해 주세요. 묻고 찾는 습관이 공부의 깊이를 만든답니다.'],
  grit: ['공부가 버거워 보이는 날에는 "요즘 많이 애쓰고 있구나" 하고 마음을 먼저 알아봐 주세요. 인정받는 경험이 다시 해 볼 힘이 된답니다.',
    '점수보다 끝까지 해낸 과정을 먼저 이야기해 주세요. 노력을 알아주는 한마디가 다음 도전의 힘이 되지요.',
    '어려운 단계를 지나는 중이에요. 학원에서 한 걸음씩 함께 가고 있으니, 집에서는 믿고 기다려 주시면 꼭 넘어선답니다.',
    '실수했을 때는 "다음엔 어떻게 해 볼까?" 하고 함께 방법을 찾아 주세요. 실수를 배움으로 바꾸는 힘이 아이를 크게 자라게 하지요.',
    '공부량이 늘면서 부담을 느낄 수 있는 시기예요. 결과보다 꾸준함을 응원해 주시면 끝까지 해내는 힘이 생긴답니다.'],
};
/** 가정 부탁 고르기: ① 숙제·단어는 꼭 (부족한 쪽을 콕 집어서) ② 공부한 교재·유인물 보고 칭찬 ③ 우리말 독서·질문 또는 끝까지 해내는 마음 */
function pickHome(age, seed, { hwCare, vocaWeak, weak }) {
  const P = policyFor(age);
  const cats = [];
  if (hwCare) cats.push('hw');
  if (vocaWeak) cats.push('voca');
  if (!cats.length) cats.push('core');
  cats.push('praise');
  cats.push(weak ? 'grit' : (seed % 2 ? 'read' : 'grit'));
  return cats.map((c, i) => { const L = P[c]; return L[(seed + i * 3) % L.length]; });
}
const policyFor = (age) => (age === 'high' || age === 'middle' ? HOME_POLICY_UPPER : HOME_POLICY);
export const HOME_POLICY = {
  core: ['단어 암기와 숙제는 영어 실력의 기본이에요. 매일 숙제를 다 했는지, 단어는 외웠는지 꼭 관심 가지고 챙겨 주세요.',
    '하루 한 번, 숙제를 다 했는지와 단어를 외웠는지 함께 확인해 주세요. 부모님의 관심이 꾸준한 습관을 만든답니다.',
    '숙제와 단어 암기는 빠뜨리지 않도록 꼭 챙겨 주세요. 매일 조금씩 해내는 습관이 쌓이면 실력은 저절로 따라오지요.',
    '단어 몇 개 물어봐 주기, 숙제 다 했는지 봐 주기, 이 두 가지만 꾸준히 해 주셔도 정말 큰 힘이 된답니다.'],
  praise: ['아이가 학원에서 공부한 교재나 유인물을 가져오면 한 번 펼쳐 보시고 "이만큼이나 했구나" 하고 칭찬해 주세요. 애쓴 흔적을 알아봐 주면 더 신나게 공부한답니다.',
    '가방 속 교재와 유인물을 가끔 함께 봐 주세요. 빨간펜으로 고친 부분까지 끝까지 해낸 걸 칭찬해 주시면 아이가 무척 뿌듯해한답니다.',
    '학원에서 받아 온 유인물이나 공부한 책을 보여 주면 꼭 칭찬해 주세요. 부모님이 알아봐 주는 순간이 다음 공부의 힘이 되지요.',
    '오늘 공부한 교재를 꺼내 보여 달라고 해 주세요. 내용을 묻기보다 "열심히 했네" 한마디면 충분하답니다.'],
  hw: ['숙제를 다 했는지, 빠진 것은 없는지 매일 한 번만 점검해 주세요. 숙제를 해 오는 습관이 영어 실력의 바탕이랍니다.',
    '숙제는 매일 정해진 시간에 책상에 앉아 하도록 챙겨 주세요. 꾸준한 습관이 실력보다 먼저랍니다.',
    '학원 가방을 싸기 전에 숙제를 다 챙겼는지 한 번만 함께 봐 주세요. 작은 확인이 성실한 습관을 만들지요.',
    '숙제를 미루지 않고 그날 끝내는 날이 많아지도록 시간을 정해 두시면 좋아요. 습관이 자리 잡으면 아이도 훨씬 편해진답니다.',
    '숙제를 끝까지 해 온 날에는 "오늘도 다 했네" 하고 꼭 알아봐 주세요. 인정받은 성실함이 다음 숙제의 힘이 되지요.',
    '숙제가 많아 보이는 날에는 나눠서 하도록 함께 계획을 세워 주세요. 끝까지 해내는 경험이 쌓이면 스스로 하게 된답니다.'],
  voca: ['단어를 외웠는지 수시로 확인해 주세요. 뜻 몇 개만 물어봐 주셔도 충분하답니다.',
    '단어 시험 전날, 외운 단어를 몇 개만 물어봐 주세요. 확인받는 경험이 꾸준한 암기 습관을 만들지요.',
    '자기 전 5분, 오늘 외운 단어 중 몇 개만 뜻을 물어봐 주세요. 짧게 자주 확인하는 것이 오래 남는답니다.',
    '단어장을 매일 한 번 펼쳤는지만 봐 주셔도 큰 도움이 돼요. 단어는 매일 조금씩이 가장 확실하지요.',
    '외운 단어를 아이가 부모님께 문제로 내 보게 해 주세요. 확인하는 재미가 생기면 암기가 훨씬 쉬워진답니다.',
    '단어 시험이 아쉬웠던 날에도 "다시 외우면 돼" 하고 다독여 주세요. 꾸준히 외우는 습관이 결국 점수가 되지요.'],
  read: ['영어는 학원에서 책임지고 가르칠게요. 집에서는 우리말 책을 꾸준히 읽게 해 주세요. 우리말 독해력과 생각하는 힘이 결국 영어 실력의 그릇이 된답니다.',
    '우리말 책을 읽고 "왜 그렇게 됐을까?", "너라면 어떻게 했을까?" 하고 질문을 주고받아 주세요. 질문하는 습관이 사고력을 키우지요.',
    '아이가 궁금한 것을 묻고 부모님도 되물어 주는 대화를 자주 나눠 주세요. 늘 질문하는 습관이 공부하는 힘이 된답니다.',
    '하루 20분, 아이가 좋아하는 우리말 책을 읽는 시간을 만들어 주세요. 책을 많이 읽은 아이가 영어 글도 깊이 이해한답니다.',
    '읽은 책 이야기를 저녁 식사 때 한마디씩 나눠 보세요. 생각을 말로 정리하는 힘이 모든 공부의 바탕이 되지요.',
    '뉴스나 생활 속 궁금한 일을 함께 이야기하며 "왜 그럴까?" 하고 물어봐 주세요. 스스로 생각하는 아이가 오래 공부한답니다.',
    '책을 다 읽으면 가장 기억에 남는 장면이 무엇인지 물어봐 주세요. 우리말로 생각을 정리하는 연습이 독해력을 키우지요.'],
  grit: ['영어 공부가 조금 버거워 보이는 날에는 "오늘도 애썼네" 하고 마음을 먼저 알아봐 주세요. 그 한마디에 다시 해 볼 힘이 생긴답니다.',
    '어려운 부분을 만나 지칠 때도 있지만, 학원에서 한 걸음씩 함께 가고 있어요. 집에서는 "천천히 해도 괜찮아" 하고 따뜻하게 응원해 주세요.',
    '점수보다 끝까지 해낸 노력을 먼저 칭찬해 주세요. 인정받은 노력이 다음 도전의 힘이 되지요.',
    '"네가 잘해 낼 거라 믿어" 한마디를 가끔 건네 주세요. 믿어 주는 마음이 아이를 오래 버티게 한답니다.',
    '어려운 걸 해낸 날에는 결과보다 과정을 이야기해 주세요. "어려웠을 텐데 끝까지 했구나" 한마디가 자신감이 되지요.',
    '영어는 누구에게나 오르막이 있는 공부예요. 잘 안 되는 시기에도 꾸준히 하는 것 자체를 응원해 주시면 꼭 넘어선답니다.',
    '실수한 날에도 "틀려도 괜찮아, 다시 하면 돼" 하고 말해 주세요. 실수를 두려워하지 않을 때 더 크게 자란답니다.'],
};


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

/** 문장 은행 추가분: 같은 영역 칩들 바로 뒤에 넣어요 (이미 있는 칩은 건너뜀, 한 번만) */
async function seedMore(env, key, seed, spread) {
  const done = await env.DB.prepare('SELECT v FROM settings WHERE k = ?').bind(key).first();
  if (done) return;
  if (spread) await env.DB.prepare('UPDATE pamus_chips SET sort = sort * 100').run();
  const rows = (await env.DB.prepare('SELECT domain, part, label, sort FROM pamus_chips').all()).results || [];
  const have = new Set(rows.map((r) => `${r.domain}|${r.part || ''}|${r.label}`));
  const lastOf = (domain, part) => { const same = rows.filter((r) => r.domain === domain && (r.part || '') === part); const dom = rows.filter((r) => r.domain === domain);
    const pool = same.length ? same : dom.length ? dom : rows; return pool.reduce((m, r) => Math.max(m, r.sort || 0), 0); };
  const stamp = kstNow().stamp;
  const bump = new Map();
  const stmts = [];
  for (const r of seed) {
    const [domain, part, grade, label, diag, remedy, apply] = r;
    if (have.has(`${domain}|${part || ''}|${label}`)) continue;
    const k = `${domain}|${part || ''}`;
    const base = bump.has(k) ? bump.get(k) : lastOf(domain, part || '');
    bump.set(k, base + 1);
    rows.push({ domain, part: part || '', label, sort: base + 1 });
    stmts.push(env.DB.prepare("INSERT INTO pamus_chips (domain, part, grade, label, diagnosis, remedy, apply, home, active, sort, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, '', 1, ?, ?)")
      .bind(domain, part || '', grade, label, diag, remedy, apply, base + 1, stamp));
  }
  for (let i = 0; i < stmts.length; i += 50) await env.DB.batch(stmts.slice(i, i + 50));
  await env.DB.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO NOTHING').bind(key, '1').run();
}
/** 칩 등급이 "B,C,D"처럼 여러 개면 그중 하나와 맞으면 돼요 */
export const gradeHas = (cg, g) => String(cg || '').split(/[,·/\s]+/).includes(g);

/** 영어홀릭 문장 전환 칩을 5묶음으로 나누고, 묶음 안에서 B·C·D 등급을 나눠요 (원장님 요청 2026-12-08) */
const HOLIC_OLD = '영어홀릭 문장 전환';
const HOLIC = [
  ['영어홀릭 ① 철자', {
    A: ['철자를 정확히 씀|영작 문장 속 단어의 철자를 정확하게 씁니다.|더 긴 문장에서도 철자 정확성을 유지하도록 하고 있습니다.'],
    B: ['비슷한 철자 혼동', '글자 순서 바뀜', '철자 일부 누락', '불필요한 글자 추가'],
    C: ['발음대로만 씀', '단수·복수 형태 혼동'],
    D: ['단어 철자 기억 불안정'] }],
  ['영어홀릭 ② 동사·문법', {
    A: ['배운 문법을 영작에 적용'],
    B: ['동사 형태 선택 실수', '주어·동사 수일치', '조동사 뒤 동사 형태', '문법 규칙 중복 적용'],
    C: ['시제 적용 혼동', '부정문 형태 실수', '의문문 어순 혼동'],
    D: ['배운 문법 적용 어려움', 'be동사·일반동사 혼동'] }],
  ['영어홀릭 ③ 어순', {
    A: ['어순이 정확함|영어 어순에 맞게 주어·동사·목적어를 바르게 놓아 문장을 만듭니다.|꾸며 주는 말이 붙은 긴 문장으로 넓혀 가고 있습니다.'],
    B: ['수식어 위치 혼동', '목적어 위치 혼동'],
    C: ['한국어 어순으로 작성', '동사 위치 혼동', '문장 구성 요소 누락'],
    D: ['주어 위치 혼동', '단어 나열식 영작'] }],
  ['영어홀릭 ④ 관사·전치사', {
    A: ['관사·전치사까지 정확|관사, 전치사, 대명사 같은 작은 단어까지 정확하게 씁니다.|틀리기 쉬운 표현까지 스스로 점검하도록 하고 있습니다.'],
    B: ['관사 사용 누락', '관사 선택 혼동', '부사 위치 혼동', '소유격 표현 실수'],
    C: ['전치사 선택 실수', '접속사 연결 어려움'],
    D: ['대명사 선택 혼동'] }],
  ['영어홀릭 ⑤ 뜻 옮기기·습관', {
    A: ['한글 문장을 정확히 영작', '스스로 검토하고 고침'],
    B: ['문장 조건 일부 누락', '완성 후 검토 부족', '같은 오류 반복', '문장 전체 의미 전달 부족'],
    C: ['직역하는 경향', '필요한 표현 떠올리기 어려움', '예문 의존도가 높음', '첨삭 후 재작성 필요', '제한 시간 내 영작 어려움'],
    D: ['한글 문장 의미 파악 어려움', '핵심 동사 선택 어려움', '힌트가 있어야 영작', '첫 단어 시작 어려움'] }],
];
async function holicGroups(env) {
  const done = await env.DB.prepare("SELECT v FROM settings WHERE k = 'pamus_holic_v1'").first();
  if (done) return;
  const old = (await env.DB.prepare("SELECT * FROM pamus_chips WHERE domain = 'Writing' AND part = ?").bind(HOLIC_OLD).all()).results || [];
  const byLabel = new Map(old.map((c) => [c.label, c]));
  const stamp = kstNow().stamp;
  const stmts = [];
  let n = 0;
  for (const [part, grades] of HOLIC) {
    for (const g of ['A', 'B', 'C', 'D']) {
      for (const item of grades[g] || []) {
        const [label, diag, remedy] = item.split('|');
        n++;
        const c = byLabel.get(label);
        if (c) stmts.push(env.DB.prepare('UPDATE pamus_chips SET part = ?, grade = ?, updated_at = ? WHERE id = ?').bind(part, g, stamp, c.id));
        else if (diag) stmts.push(env.DB.prepare("INSERT INTO pamus_chips (domain, part, grade, label, diagnosis, remedy, apply, home, active, sort, updated_at) VALUES ('Writing', ?, ?, ?, ?, ?, '파닉스 제외 전 반', '', 1, ?, ?)")
          .bind(part, g, label, diag, remedy, (old[0] ? old[0].sort : 0) + n, stamp));
      }
    }
  }
  for (let i = 0; i < stmts.length; i += 50) await env.DB.batch(stmts.slice(i, i + 50));
  // 칩 순서 정리: 영역 → 세부 항목 → 원래 순서 (묶음이 화면에서 차례로 나오게)
  const all2 = (await env.DB.prepare('SELECT id, domain, part, sort FROM pamus_chips ORDER BY sort, id').all()).results || [];
  const dFirst = new Map(), aFirst = new Map();
  all2.forEach((c, i) => { if (!dFirst.has(c.domain)) dFirst.set(c.domain, i); const k = `${c.domain}|${c.part || ''}`; if (!aFirst.has(k)) aFirst.set(k, i); });
  const holicIdx = (p) => HOLIC.findIndex(([x]) => x === p);
  const ordered = all2.map((c, i) => ({ c, i })).sort((a, b) => (dFirst.get(a.c.domain) - dFirst.get(b.c.domain))
    || ((holicIdx(a.c.part) >= 0 && holicIdx(b.c.part) >= 0) ? holicIdx(a.c.part) - holicIdx(b.c.part) : aFirst.get(`${a.c.domain}|${a.c.part || ''}`) - aFirst.get(`${b.c.domain}|${b.c.part || ''}`))
    || a.i - b.i);
  const up = ordered.map(({ c }, k) => env.DB.prepare('UPDATE pamus_chips SET sort = ? WHERE id = ?').bind((k + 1) * 10, c.id));
  for (let i = 0; i < up.length; i += 50) await env.DB.batch(up.slice(i, i + 50));
  await env.DB.prepare("INSERT INTO settings (k, v) VALUES ('pamus_holic_v1', '1') ON CONFLICT(k) DO NOTHING").run();
}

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
  await seedMore(env, 'pamus_seed_v2', PAMUS_SEED_V2, true);
  await seedMore(env, 'pamus_seed_v3', PAMUS_SEED_V3, false);
  await holicGroups(env);
  await seedMore(env, 'pamus_seed_v4', PAMUS_SEED_V4, true);
  await seedMore(env, 'pamus_seed_v5', PAMUS_SEED_V5, true);
  await seedMore(env, 'pamus_seed_v6', PAMUS_SEED_V6, true);
  // 원장님이 엑셀로 고친 영어홀릭 등급·문장 적용 (칩 이름으로 찾기)
  if (!(await env.DB.prepare("SELECT v FROM settings WHERE k = 'pamus_holic_v2'").first())) {
    const stamp = kstNow().stamp;
    const st = HOLIC_V2.map(([grp, grade, label, diag, remedy]) => env.DB.prepare("UPDATE pamus_chips SET part = ?, grade = ?, diagnosis = ?, remedy = ?, updated_at = ? WHERE domain = 'Writing' AND part LIKE '영어홀릭%' AND label = ?")
      .bind(`영어홀릭 ${grp}`, grade.replace(/\s+/g, ''), diag, remedy, stamp, label));
    for (let i = 0; i < st.length; i += 50) await env.DB.batch(st.slice(i, i + 50));
    await env.DB.prepare("INSERT INTO settings (k, v) VALUES ('pamus_holic_v2', '1') ON CONFLICT(k) DO NOTHING").run();
  }
  // 보고 읽기도 파닉스반(사운드닥터 3권부터)까지 (원장님 2026-12-08)
  if (!(await env.DB.prepare("SELECT v FROM settings WHERE k = 'pamus_apply_v2'").first())) {
    await env.DB.prepare("UPDATE pamus_chips SET apply = '전 반' WHERE domain = 'Speaking' AND part = '보고 읽기'").run();
    await env.DB.prepare("INSERT INTO settings (k, v) VALUES ('pamus_apply_v2', '1') ON CONFLICT(k) DO NOTHING").run();
  }
  // 듣고 따라 말하기는 파닉스반까지 전 반 (원장님 2026-12-08)
  if (!(await env.DB.prepare("SELECT v FROM settings WHERE k = 'pamus_apply_v1'").first())) {
    await env.DB.prepare("UPDATE pamus_chips SET apply = '전 반' WHERE domain = 'Speaking' AND part = '듣고 따라 말하기'").run();
    await env.DB.prepare("INSERT INTO settings (k, v) VALUES ('pamus_apply_v1', '1') ON CONFLICT(k) DO NOTHING").run();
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
  return { skills, attitude, style, age: opts.age || 'low', seed: seedOf(opts.name || opts.seed || '') + periodIdx(opts.from), hwRate: opts.hwRate ?? null, vocaRetest: !!opts.vocaRetest };
}

/** 리포트 칸: 영역별 진단 / 학습 모습 / 학원 보완 / 가정 부탁 */
const okLine = (t) => { const x = String(t || '').trim(); return x.length >= 12 && x.length <= 400 && !/[A-D]\s*(등급|단계)|등급|스스로 해요|거의 해요|연습 중|다시 배우는 중/.test(x); };
export function pamusSections(p, c) {
  if (!p) return null;
  const rw = new Map();
  for (const line of (c && c.pamus_diag) || []) { const i = String(line).indexOf('|'); if (i > 0) { const k = String(line).slice(0, i).trim(), v = String(line).slice(i + 1).trim(); if (okLine(v)) rw.set(k.replace(/\s+/g, ''), v); } }
  const uniq = (arr) => [...new Set(arr.map((x) => String(x || '').trim()).filter(Boolean))];
  const diag = p.skills.map((s) => ({
    label: s.label, grade: s.grade, parent: s.parent, up: s.up, prev: s.prev,
    bank: uniq([...s.chips.filter((c) => gradeHas(c.grade, s.grade)).map((c) => c.diagnosis), ...s.chips.filter((c) => !gradeHas(c.grade, s.grade)).map((c) => c.diagnosis)]).join(' '),
    text: '',
    memo: uniq(s.memos.map((m) => m.text.replace(/[.\s]+$/, ''))).join(' / '),
  }));
  for (const d of diag) d.text = (d.bank && rw.get(d.label.replace(/\s+/g, ''))) || d.bank;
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
    ...ranked.filter((s) => s.grade !== 'A').flatMap((s) => s.chips.filter((c) => gradeHas(c.grade, s.grade)).map((c) => c.remedy)),
    ...careAtt.flatMap((a) => a.chips.filter((c) => c.grade === '관리 필요').map((c) => c.remedy)),
    ...ranked.filter((s) => s.grade === 'A').flatMap((s) => s.chips.filter((c) => gradeHas(c.grade, 'A')).map((c) => c.remedy)),
  ]).slice(0, 6);
  const rr = ((c && c.pamus_remedy) || []).filter(okLine);
  if (remedy.length && rr.length >= remedy.length) remedy.splice(0, remedy.length, ...rr.slice(0, remedy.length));
  const seed = p.seed || 0;
  const hwCare = (p.hwRate != null && p.hwRate < 100) || p.attitude.some((a) => a.key.endsWith('과제 수행') && a.care > 0);
  const vocaWeak = !!p.vocaRetest || p.skills.some((s) => s.domain === 'Vocabulary' && (s.grade === 'C' || s.grade === 'D'));
  const weak = ranked.some((s) => s.grade === 'C' || s.grade === 'D') || careAtt.length > 0;
  const home = pickHome(p.age, seed, { hwCare, vocaWeak, weak });
  return { diag, look, remedy, home };
}

export function pamusBrief(p) {
  const s = pamusSections(p);
  if (!s) return '';
  const L = ['PAMUS 영역 평가 (선생님이 고른 문장 은행 문장 — strengths·practice·academy_plan은 이 문장과 메모에 있는 사실만 근거로, 새 사실을 지어내지 않습니다. 등급 글자(A~D)·단계 이름(스스로 해요·연습 중 등)·"등급"이라는 말은 절대 쓰지 않습니다):'];
  for (const d of s.diag) L.push(`- ${d.label}: 관찰 단계 ${d.parent || '-'} (학부모께는 단계·등급을 쓰지 않음)${d.up ? ' (지난 기간보다 올라감)' : ''}${d.text ? ` — ${d.text}` : ''}${d.memo ? ` / 선생님 메모(가장 구체적인 근거): ${d.memo}` : ''}`);
  if (s.look.length) L.push(`학습 모습: ${s.look.join(' ')}`);
  if (s.remedy.length) L.push(`학원 보완 지도: ${s.remedy.join(' ')}`);
  L.push(`pamus_diag 쓰기: 위 영역마다 한 줄씩 "영역 이름|진단" 형식으로 씁니다 (영역 이름은 위와 똑같이: ${s.diag.map((d) => d.label).join(', ')}). 진단은 위 문장의 뜻을 그대로 두고 표현만 자연스럽게 바꿔 1~2문장으로 씁니다. 새 사실·점수·장면을 더하지 않고, 등급·단계라는 말을 쓰지 않습니다. 아직 연습 중인 영역은 아쉬운 점 뒤에 지금 어떻게 연습하며 나아지고 있는지를 긍정적으로 한 문장 덧붙입니다 (예: "철자를 자주 틀렸지만, 소리 내어 읽고 천천히 써 보며 훈련하는 중이에요."). "지난 리포트 표현"이 있으면 같은 말투·같은 문장 시작을 피합니다.`);
  if (s.remedy.length) L.push('pamus_remedy 쓰기: "학원 보완 지도" 문장들을 같은 뜻으로 표현만 바꿔 항목마다 한 문장씩 씁니다 (개수는 같게).');
  return L.join('\n');
}

const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const GCOL = { A: '#d8f0c8', B: '#d8e8ff', C: '#fff1b8', D: '#ffe3cc' };
export function pamusDiagHtml(s) {
  if (!s || !s.diag.length) return '';
  // 학부모 리포트에는 등급(A~D)·단계 이름을 보여 주지 않아요 (절대평가가 아니라서) — 관찰 문장만
  const list = [...s.diag].sort((a, b) => (b.up ? 1 : 0) - (a.up ? 1 : 0));
  return `<div class="pdiag">${list.map((d) => `<div class="pd"><div class="pdh"><b>${esc(d.label)}</b>${d.up ? '<span class="pup">▲ 지난 기간보다 한 걸음 성장했어요</span>' : ''}</div>${d.text ? `<div class="pdt">${esc(d.text)}</div>` : ''}${d.memo ? `<div class="pdm">수업 관찰: ${esc(d.memo)}</div>` : ''}</div>`).join('')}
  <div class="plegend">점수나 등급이 아니라, 수업 중 선생님이 관찰한 지금의 모습이에요.</div></div>`;
}
export const PAMUS_CSS = `.pdiag{display:grid;gap:8px}.pd{border:1px solid #efecf6;border-radius:12px;padding:10px 12px;background:#fff}.pdh{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px}.pdh b{font-size:14px}
.pg{font-size:12px;padding:2px 9px;border-radius:999px;font-weight:600}.pup{font-size:12px;color:#2f8f5b;font-weight:600}.pdt{font-size:14px}.plegend{font-size:12px;color:#8a8ea0;margin-top:4px}
.pdm{font-size:13px;color:#5b6bb5;margin-top:3px}.dnote{font-size:15px;line-height:1.7}`;

export function pamusText(s) {
  if (!s) return [];
  return s.diag.map((d) => `${d.label}${d.up ? ' (한 걸음 성장)' : ''}${d.text ? `: ${d.text}` : ''}${d.memo ? ` (수업 관찰: ${d.memo})` : ''}`);
}
export { dateShort };
