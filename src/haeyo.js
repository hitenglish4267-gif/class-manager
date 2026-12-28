// 학부모 리포트 문장을 선생님이 직접 쓴 말투로: "~합니다/~있습니다" → "~해요/~있어요", 딱딱한 표현 다듬기
const S0 = 0xac00;
const parts = (ch) => { const c = ch.charCodeAt(0) - S0; if (c < 0 || c > 11171) return null; return { l: Math.floor(c / 588), v: Math.floor((c % 588) / 28), t: c % 28 }; };
const join = (l, v, t = 0) => String.fromCharCode(S0 + l * 588 + v * 28 + t);
// 모음 번호: ㅏ0 ㅐ1 ㅑ2 ㅓ4 ㅔ5 ㅕ6 ㅗ8 ㅘ9 ㅙ10 ㅚ11 ㅜ13 ㅝ14 ㅞ15 ㅟ16 ㅡ18 ㅢ19 ㅣ20
/** 받침 없는 동사 어간 마지막 글자 + 아/어요 (줄임) */
function contract(ch) {
  if (ch === '하') return '해요';
  if (ch === '되') return '돼요';
  const p = parts(ch);
  if (!p) return null;
  const { l, v } = p;
  const map = { 0: [0, ''], 1: [1, ''], 4: [4, ''], 5: [5, ''], 6: [6, ''], 8: [9, ''], 13: [14, ''], 18: [4, ''], 20: [6, ''], 11: [10, ''] };
  if (map[v]) return join(l, map[v][0]) + '요';
  return ch + (v === 0 || v === 8 ? '아요' : '어요');
}
export function haeyo(text) {
  let t = String(text ?? '');
  if (!/니다|경향|필요가 있/.test(t)) return t;
  t = t.replace(/하는 경향이 있습니다/g, '하는 편이에요').replace(/경향이 있습니다/g, '편이에요').replace(/경향이 있어요/g, '편이에요')
    .replace(/할 필요가 있습니다/g, '하면 좋아요');
  // 명사 + 입니다 → 예요/이에요
  t = t.replace(/([가-힣])입니다/g, (m, ch) => { const p = parts(ch); return ch + (p && p.t ? '이에요' : '예요'); });
  // ~습니다: 앞 글자(받침 있음) + 아요/어요
  t = t.replace(/([가-힣])습니다/g, (m, ch) => {
    const p = parts(ch); if (!p) return m;
    if (ch === '있' || ch === '없' || ch === '었' || ch === '였' || ch === '겠') return ch + '어요';
    if (ch === '았') return '았어요';
    // ㅂ 불규칙 (자연스럽다 → 자연스러워요, 어렵다 → 어려워요)
    if (p.t === 17 && !['잡', '좁', '입', '씹', '업', '뽑', '접'].includes(ch)) return join(p.l, p.v) + '워요';
    return ch + ((p.v === 0 || p.v === 8) ? '아요' : '어요');
  });
  // ~ㅂ니다: 받침 ㅂ(17)을 빼고 줄임
  t = t.replace(/([가-힣])니다/g, (m, ch) => {
    const p = parts(ch); if (!p || p.t !== 17) return m;
    // ~답니다/~랍니다는 그대로 둠 (된답니다 → 된다요 처럼 어색해짐)
    if (ch === '답' || ch === '랍') return m;
    // ㄹ 탈락 동사 (만듭니다 → 만들어요, 압니다 → 알아요)
    const L = { 듭: '들어요', 압: '알아요', 놉: '놀아요', 삽: '살아요', 엽: '열어요', 붑: '불어요' };
    if (L[ch]) return L[ch];
    const base = join(p.l, p.v);
    return contract(base) || m;
  });
  return t;
}

// ── 리포트 문장 다듬기 (원장님 요청 2026-12-28) ──
// 1) AI가 섞어 쓰는 엉뚱한 글자(한자·일본어·러시아어 등)와 뜬금없는 영어 단어 빼기
// 2) "도와줄게요" 같은 AI 말투를 선생님 말투("꼼꼼히 지도할게요", "꼼꼼히 관리하고 챙길게요")로
const FOREIGN = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u3040-\u30FF\u0400-\u04FF\u0E00-\u0E7F\u0600-\u06FF\u0590-\u05FF]+/g;
const KEEP_EN = new Set(('vocabulary unit final test retest day lesson achievement pattern i-pattern reading writing speaking grammar story keywords comprehension syntax '
  + 'workbook daily check up 4cc pamus ok q&a a b c d s v o c m sight word words phonics power voca stella prestella silverstella interstella holic').split(' '));
export function allowWords(facts) {
  const set = new Set();
  try { for (const w of JSON.stringify(facts || {}).match(/[A-Za-z][A-Za-z'\-]*/g) || []) set.add(w.toLowerCase()); } catch { /* */ }
  return set;
}
const PROMISE = [
  [/(꼼꼼히\s*)?도와\s*(줄|드릴)\s*게요/g, '꼼꼼히 지도할게요'],
  [/(꼼꼼히\s*)?도와\s*(주|드리)겠습니다/g, '꼼꼼히 지도하겠습니다'],
  [/(꼼꼼히\s*)?도와\s*(줄|드릴)\s*거예요/g, '꼼꼼히 지도할 거예요'],
  [/(꼼꼼히\s*)?도와\s*(주|드리)고\s*있(어요|습니다)/g, '꼼꼼히 지도하고 있$3'],
  [/(꼼꼼히\s*)?도울게요/g, '꼼꼼히 지도할게요'],
  [/(꼼꼼히\s*)?돕겠습니다/g, '꼼꼼히 지도하겠습니다'],
  [/도움을\s*(줄|드릴)\s*게요/g, '더 꼼꼼히 관리하고 챙길게요'],
  [/도움을\s*(주|드리)겠습니다/g, '더 꼼꼼히 관리하고 챙기겠습니다'],
];
export function tidyText(text, allow) {
  let t = String(text ?? '');
  if (!t) return t;
  t = memoSentence(t);
  for (const [re, to] of PROMISE) t = t.replace(re, to);
  // 근거 없이 장담하는 말("점점 잘할 거예요", "곧 나아질 거예요")은 원장님 말투로 바꿔요
  if (/(거예요|것이에요|것입니다|겁니다)/.test(t)) {
    const SAFE = '시간이 지나면서 점차 나아지니 걱정하지 않으셔도 돼요.';
    let used = false;
    t = t.split(/(?<=[.!?])\s+/).map((x) => {
      if (/(잘할|잘하게 될|나아질|좋아질|늘|성장할|해낼|익숙해질|자연스러워질|정확해질|탄탄해질|빨라질|수 있을|될)\s*(거예요|것이에요|것입니다|겁니다)/.test(x)) { if (used) return ''; used = true; return SAFE; }
      return x;
    }).filter(Boolean).join(' ');
  }
  if (FOREIGN.test(t)) {
    FOREIGN.lastIndex = 0;
    // 다른 나라 글자가 섞인 문장은 빼요 (그 문장 하나뿐이면 글자만 빼요)
    const sents = t.split(/(?<=[.!?])\s+/);
    const ok = sents.filter((x) => !new RegExp(FOREIGN.source).test(x));
    t = (ok.length ? ok.join(' ') : t).replace(FOREIGN, '');
  }
  if (allow && /[가-힣]/.test(t)) {
    // 한국어 문장 속 영어 단어: 교재·진도·시험 기록에 나온 말이거나 정해 둔 말만 남겨요
    const bad = (w) => !KEEP_EN.has(w.toLowerCase()) && !allow.has(w.toLowerCase()) && /^[a-z]/.test(w) && w.length >= 3;
    const sents = t.split(/(?<=[.!?。])\s+/);
    const keep = sents.filter((s) => !(s.match(/[A-Za-z][A-Za-z'\-]*/g) || []).some((w) => bad(w) && new RegExp(`${w}[가-힣]`).test(s)));
    t = (keep.length ? keep : sents).join(' ');
    t = t.replace(/[A-Za-z][A-Za-z'\-]*/g, (w) => (bad(w) ? '' : w));
    // 혼자 떨어진 소문자 영어 단어(예: "rat")는 '단어·표현·패턴·소리' 같은 말 뒤에서 소개할 때나 따옴표 안일 때만 남겨요
    t = t.replace(/(^|[^A-Za-z'\-,\s]\s*|[가-힣]\s+)([a-z][a-z'\-]*)(?=\s*[가-힣.,!?]|$)/g, (m, pre, w, off, all) => {
      if (KEEP_EN.has(w)) return m;
      const before = all.slice(Math.max(0, off - 12), off + pre.length);
      const around = all.slice(Math.max(0, off - 1), off + m.length + 1);
      const phrase = /[A-Za-z]\s*,?\s*$/.test(all.slice(0, off + pre.length)) || /^\s*,?\s*[A-Za-z]/.test(all.slice(off + m.length));
      if (phrase || /["'“‘]/.test(around) || /(단어|표현|패턴|문장|소리|발음|대명사|동사|명사|형용사|부사|전치사|접속사|구문|사이트워드)\s*$/.test(before.replace(/\s+$/, '') + ' ')) return m;
      return pre;
    });
  }
  return t.replace(/\(\s*\)/g, '').replace(/[ \t]{2,}/g, ' ').replace(/\s+([.,!?])/g, '$1').trim();
}

// 선생님이 메모를 "발표 잘함, 단어 틀림, 일기 씀"처럼 줄여 써도 문장으로 풀기 (원장님 요청 2026-12-28)
const NOUN_EUM = new Set(['마음', '처음', '다음', '이름', '지금', '조금', '모음', '웃음', '울음', '걸음', '믿음', '질문', '얼음', '느낌']);
const ENDS = { 함: '했어요', 됨: '됐어요', 옴: '왔어요', 봄: '봤어요', 줌: '줬어요', 씀: '썼어요', 림: '렸어요', 김: '겼어요', 짐: '졌어요', 움: '웠어요', 킴: '켰어요', 임: '였어요', 냄: '냈어요', 챔: '챘어요', 깸: '깼어요', 셈: '셌어요' };
function memoWord(w) {
  if (/[요다]$/.test(w)) return null;
  const last = w.slice(-1);
  if (ENDS[last]) return w.slice(0, -1) + ENDS[last];
  if (last === '음' && w.length >= 2 && !NOUN_EUM.has(w)) {
    const stem = w.slice(0, -1);
    const c = stem.charCodeAt(stem.length - 1) - 0xac00;
    if (c < 0 || c > 11171) return null;
    const v = Math.floor((c % 588) / 28); // 0 ㅏ, 8 ㅗ
    return stem + (v === 0 || v === 8 ? '았어요' : '었어요');
  }
  return null;
}
export function memoSentence(text) {
  const t = String(text ?? '');
  if (!/[함됨옴봄줌씀림김짐움킴임냄음](\s*[,.·\n/]|\s*$)/.test(t)) return t;
  return t.split(/\s*[,·\n/]\s*|(?<=[함됨옴봄줌씀림김짐움킴임냄음])\.\s*/).map((cl) => {
    const c = cl.trim();
    if (!c) return '';
    const m = c.match(/([가-힣]+)$/);
    const conv = m ? memoWord(m[1]) : null;
    const s = conv ? c.slice(0, c.length - m[1].length) + conv : c;
    return /[.!?]$/.test(s) ? s : `${s}.`;
  }).filter(Boolean).join(' ');
}
