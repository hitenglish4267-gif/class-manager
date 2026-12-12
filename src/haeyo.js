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
