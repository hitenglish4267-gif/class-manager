// 앱 화면이 부르는 기능들 (주소별 처리)

import { all, first, run, getSettings, setSetting, DEFAULT_SETTINGS } from './db.js';
import { json, bad, HttpError, randomToken, hashPassword, kstNow, addDays, normPhone, dowOf } from './util.js';
import { buildDay } from './context.js';
import { parseTracks } from './progress.js';
import { generate, sendMessages, refreshIfExists, attendanceAlert, buildSendItem, applyOverride, ATT_LABEL, HW_LABEL, testText, startHm } from './messages.js';
import { solapiStatus, solapiBalance, sendBatch, authMode, kakaoOnly } from './solapi.js';
import { oauthStatus, getAccessToken } from './solapi-oauth.js';
import { renderTemplate, checkKakaoFields, kakaoVariables, kakaoFieldText } from './render.js';
import { HOMEWORK_CARDS } from './homework-cards.js';
import { RECOMMENDED_KAKAO, DEFAULT_SMS, KIND_LABELS, CUSHION_LABELS, BASIC_ONLY_KINDS } from './defaults.js';
import { worksList, workRow, workUpload, workUpdate, workDelete, workImage, workAnalyze, worksForReport, WORK_TYPES } from './works.js';
import { mediaStart, mediaPart, mediaComplete, mediaDelete, mediaList, r2Ready } from './media.js';
import { pamusDay, savePamusGrades, savePamusAreas, savePamusTrack, savePamusStyle, loadChips, saveChip, TRACKS } from './pamus.js';
import { evalDay, saveEvalMarks, saveDayNote, saveEvalDayItems, processQueue, contentOf, cleanContent, ruleWrite, reportHtml, reportText, growthSettings, periodFor, polishComment, polishField, polishAll, NOTE_FIELDS, EVAL_MARKS, oneWeek, REPORT_KIND, MSG_KIND, periodOfKind, ensureReports, planFor, extTestsFor, removeSkipped, homeShown, planText, autoPlan, PLAN_FIELDS } from './growth.js';

import { readingBooks, readingList, readingSave, readingComment } from './reading.js';

const SESSION_DAYS = 60;

// ───────── 로그인 ─────────
function cookieOf(request, name) {
  const c = request.headers.get('Cookie') || '';
  const m = c.match(new RegExp('(?:^|; )' + name + '=([^;]+)'));
  return m ? decodeURIComponent(m[1]) : null;
}

export async function getMe(env, request) {
  const token = cookieOf(request, 'sid');
  if (!token) return null;
  const s = await first(env, 'SELECT * FROM sessions WHERE token = ? AND expires > ?', token, Date.now());
  if (!s) return null;
  if (s.role === 'director') return { role: 'director', id: 0, name: '원장' };
  const t = await first(env, 'SELECT id, name, active FROM teachers WHERE id = ?', s.teacher_id);
  if (!t || !t.active) return null;
  return { role: 'teacher', id: t.id, name: t.name };
}

async function newSession(env, role, teacherId, request) {
  const token = randomToken(32);
  await run(env, 'INSERT INTO sessions (token, role, teacher_id, expires) VALUES (?, ?, ?, ?)', token, role, teacherId || null, Date.now() + SESSION_DAYS * 864e5);
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `sid=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure}`;
}

async function boot(env, request, me, version) {
  const settings = await getSettings(env);
  const teachers = await all(env, 'SELECT id, name FROM teachers WHERE active = 1 ORDER BY sort, name');
  return {
    setup: !settings.director_pw, academy: settings.academy, version, me,
    people: [{ who: 'director', name: '원장' }, ...teachers.map((t) => ({ who: String(t.id), name: t.name }))],
    today: kstNow().date,
  };
}

async function setup(env, request, body) {
  const settings = await getSettings(env);
  if (settings.director_pw) throw bad('이미 설정이 끝났어요');
  if (!String(body.password || '').trim() || String(body.password).length < 4) throw bad('비밀번호는 4자 이상으로 정해 주세요');
  const salt = randomToken(16);
  await setSetting(env, 'director_salt', salt);
  await setSetting(env, 'director_pw', await hashPassword(String(body.password), salt));
  await setSetting(env, 'academy', String(body.academy || '').trim());
  const c = await first(env, 'SELECT COUNT(*) AS n FROM courses');
  if (!c.n) {
    let i = 0;
    for (const n of ['중등', '초등 리딩', '초등 파닉스']) await run(env, 'INSERT INTO courses (name, sort) VALUES (?, ?)', n, i++);
  }
  return newSession(env, 'director', null, request);
}

async function login(env, request, body) {
  const settings = await getSettings(env);
  const pw = String(body.password || '');
  if (body.who === 'director') {
    if (!settings.director_pw || (await hashPassword(pw, settings.director_salt)) !== settings.director_pw) throw new HttpError(401, '비밀번호가 맞지 않아요');
    return newSession(env, 'director', null, request);
  }
  const t = await first(env, 'SELECT * FROM teachers WHERE id = ? AND active = 1', Number(body.who));
  if (!t || !t.pw || (await hashPassword(pw, t.salt)) !== t.pw) throw new HttpError(401, '비밀번호가 맞지 않아요');
  return newSession(env, 'teacher', t.id, request);
}

// ───────── 권한 ─────────
async function teacherOwnsClass(env, me, classId) {
  if (me.role === 'director') return true;
  const c = await first(env, 'SELECT teacher_id FROM classes WHERE id = ?', Number(classId));
  return c && c.teacher_id === me.id;
}
async function assertStudent(env, me, studentId) {
  const s = await first(env, 'SELECT s.id, s.class_id, c.teacher_id FROM students s LEFT JOIN classes c ON c.id = s.class_id WHERE s.id = ?', Number(studentId));
  if (!s) throw bad('학생을 찾을 수 없어요');
  if (me.role !== 'director' && s.teacher_id !== me.id) throw new HttpError(403, '내 반 학생이 아니에요');
  return s;
}
function directorOnly(me) { if (me.role !== 'director') throw new HttpError(403, '원장님만 바꿀 수 있어요'); }

async function visibleStudentIds(env, me) {
  if (me.role === 'director') return null;
  const rows = await all(env, 'SELECT s.id FROM students s JOIN classes c ON c.id = s.class_id WHERE c.teacher_id = ?', me.id);
  return new Set(rows.map((r) => r.id));
}

// ───────── 공통 정보 ─────────
async function meta(env, me) {
  const settings = await getSettings(env);
  const courses = await all(env, 'SELECT id, name, sort FROM courses WHERE deleted = 0 ORDER BY sort, id');
  const curricula = await all(env, `SELECT c.id, c.name, c.course_id, c.cycle, COUNT(l.id) AS lessons, MIN(l.seq) AS first_seq, MAX(l.seq) AS last_seq
    FROM curricula c LEFT JOIN lessons l ON l.curriculum_id = c.id WHERE c.deleted = 0 GROUP BY c.id ORDER BY c.name`);
  const teachers = await all(env, 'SELECT id, name FROM teachers WHERE active = 1 ORDER BY sort, name');
  return {
    me, academy: settings.academy, courses, curricula, teachers,
    hw_buttons: settings.hw_buttons, reasons: settings.reasons, schedule: settings.schedule, tests: settings.tests,
    r2: r2Ready(env), today: kstNow().date, growth: growthSettings(settings), evalMarks: EVAL_MARKS,
    send_policy: { director_only: true, copy: 'sample', ...(settings.send_policy || {}) },
  };
}

async function today(env, me, url) {
  const date = url.searchParams.get('date') || kstNow().date;
  const allDays = url.searchParams.get('all') === '1';
  const ctx = await buildDay(env, date, { allDays, teacherId: me.role === 'teacher' ? me.id : null });
  const lessons = {};
  for (const [id, c] of ctx.curricula) lessons[id] = c.lessons.map((l) => ({ id: l.id, seq: l.seq, title: l.title, content: l.content, homework: l.homework }));
  const teachers = await all(env, 'SELECT id, name FROM teachers');
  const tMap = new Map(teachers.map((t) => [t.id, t.name]));
  // 출석 현황판 (요일 기준 오늘 수업 반 전체)
  const boardCtx = allDays ? await buildDay(env, date, { teacherId: me.role === 'teacher' ? me.id : null }) : ctx;
  const board = { present: 0, late: 0, absent: 0, none: 0, pendingClasses: [] };
  for (const c of boardCtx.classes) {
    let pending = 0;
    for (const s of c.students) {
      const a = s.day.att;
      if (a === 'present' || a === 'late' || a === 'absent') board[a]++;
      else if (!s.day.reason) { board.none++; pending++; }
    }
    if (pending && pending === c.students.filter((s) => !s.day.reason).length) board.pendingClasses.push({ id: c.id, name: c.name, time: c.time });
  }
  return {
    date, dow: dowOf(date), board,
    classes: await withScans(env, date, ctx.classes.map((c) => ({ ...c, teacher_name: tMap.get(c.teacher_id) || '' }))),
    lessons,
    curricula: [...ctx.curricula.values()].map((c) => ({ id: c.id, name: c.name, course_id: c.course_id, cycle: c.cycle })),
  };
}

// 오늘 수업 화면에 학원증 스캔 시각(등원·하원) 붙이기
async function withScans(env, date, classes) {
  const rows = await all(env, "SELECT student_id, kind, at FROM scans WHERE date = ? AND kind IN ('arrive', 'leave')", date).catch(() => []);
  if (!rows.length) return classes;
  const m = new Map();
  for (const r of rows) { if (!m.has(r.student_id)) m.set(r.student_id, {}); m.get(r.student_id)[r.kind] = r.at; }
  for (const c of classes) for (const s of c.students || []) if (m.has(s.id)) s.scan = m.get(s.id);
  return classes;
}

// ───────── 학원증 스캔 (등원 · 숙제 확인 · 하원) ─────────
// 등원 스캔은 시각 기록 + 오늘 수업 출석 체크 (수업 시작 10분 넘으면 지각, 출결·지각 알림톡은 보내지 않아요), 하원은 시각만 기록
// 숙제 확인은 오늘 수업의 숙제 칸(완료·미흡·미제출)에 바로 들어가요
// 수업 시작 후 이 시간(분)이 지나서 등원 스캔하면 지각 (7층이라 엘리베이터 대기 감안, 2026-12-06 원장님 요청 5분 → 10분)
const SCAN_LATE_MIN = 10;
// 수업 시작 대비 몇 분 늦었는지 (오후 수업을 "4:00"처럼 12시간제로 적은 경우도 계산)
function lateMinutes(classTime, at) {
  const start = startHm(classTime);
  if (!start) return null;
  const toMin = (hm) => { const [a, b] = hm.split(':').map(Number); return a * 60 + b; };
  let d = toMin(at.slice(0, 5)) - toMin(start);
  if (d > 12 * 60 - 1 && toMin(start) < 12 * 60) d -= 12 * 60;
  return { start, mins: d };
}
const SCAN_HW = { done: 'done', part: 'partial', partial: 'partial', none: 'missing', missing: 'missing' };
async function scanStudents(env) {
  const list = await all(env, `SELECT s.id, s.name, s.card_no, c.name AS cls, c.time FROM students s LEFT JOIN classes c ON c.id = s.class_id
    WHERE s.deleted = 0 AND s.card_no != '' ORDER BY s.card_no`);
  return { list, today: kstNow().date };
}
async function scanLog(env, url) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('date') || '') ? url.searchParams.get('date') : kstNow().date;
  const rows = await all(env, `SELECT x.student_id, x.kind, x.at, x.hw, x.by_name, s.name, s.card_no, c.name AS cls FROM scans x
    LEFT JOIN students s ON s.id = x.student_id LEFT JOIN classes c ON c.id = s.class_id WHERE x.date = ? ORDER BY x.at DESC`, date);
  return { date, rows };
}
async function scanSave(env, me, body, ctx) {
  const kind = ['arrive', 'leave', 'homework'].includes(body.kind) ? body.kind : null;
  if (!kind) throw bad('스캔 종류가 올바르지 않아요');
  const no = String(body.card_no || '').replace(/\D/g, '');
  const s = no ? await first(env, `SELECT s.id, s.name, s.class_id, s.card_no, c.name AS cls, c.time FROM students s LEFT JOIN classes c ON c.id = s.class_id
    WHERE s.deleted = 0 AND (s.card_no = ? OR s.card_no = ?)`, no, no.padStart(6, '0')) : null;
  if (!s) return { ok: false, notFound: true, card_no: no };
  const t = kstNow();
  const date = t.date;
  const at = new Date(Date.now() + 9 * 3600e3).toISOString().slice(11, 19);
  const prev = await first(env, 'SELECT at, hw FROM scans WHERE date = ? AND student_id = ? AND kind = ?', date, s.id, kind);
  const student = { id: s.id, name: s.name, cls: s.cls || '', time: s.time || '', card_no: s.card_no };
  if (kind !== 'homework') {
    if (prev) return { ok: true, dup: true, student, at: prev.at };
    await run(env, 'INSERT INTO scans (date, student_id, kind, at, by_name, created_at) VALUES (?, ?, ?, ?, ?, ?)', date, s.id, kind, at, me.name || '', t.stamp);
    // 등원 스캔 → 오늘 수업 출석 체크 (아직 체크 안 했을 때만, 알림톡은 보내지 않아요)
    // 수업 시작 후 SCAN_LATE_MIN분이 지나면 '지각', 아니면 '출석'
    let att = '', late = null;
    if (kind === 'arrive' && s.class_id) {
      const d = await first(env, 'SELECT att FROM days WHERE date = ? AND student_id = ?', date, s.id);
      if (!d || !d.att) {
        late = lateMinutes(s.time, at);
        att = late && late.mins > SCAN_LATE_MIN ? 'late' : 'present';
        await run(env, `INSERT INTO days (date, student_id, class_id, att, att_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(date, student_id) DO UPDATE SET att = excluded.att, att_at = excluded.att_at, updated_at = excluded.updated_at`, date, s.id, s.class_id, att, t.stamp, t.stamp);
        ctx.waitUntil(refreshIfExists(env, date).catch(() => {}));
      } else att = d.att;
    }
    const other = await first(env, 'SELECT at FROM scans WHERE date = ? AND student_id = ? AND kind = ?', date, s.id, kind === 'leave' ? 'arrive' : 'leave');
    return { ok: true, student, at, att, late: late && late.mins > 0 ? late.mins : 0, lateLimit: SCAN_LATE_MIN, other: other ? other.at : '' };
  }
  // 숙제: 결과를 골라야 기록돼요
  const hw = SCAN_HW[body.hw];
  if (!hw) return { ok: true, needHw: true, student, prev: prev ? { at: prev.at, hw: prev.hw } : null };
  if (!s.class_id) throw bad(`${s.name} 학생은 반이 없어서 숙제 칸에 넣을 수 없어요`);
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO scans (date, student_id, kind, at, hw, by_name, created_at) VALUES (?, ?, 'homework', ?, ?, ?, ?)
      ON CONFLICT(date, student_id, kind) DO UPDATE SET at = excluded.at, hw = excluded.hw, by_name = excluded.by_name`).bind(date, s.id, at, hw, me.name || '', t.stamp),
    env.DB.prepare(`INSERT INTO days (date, student_id, class_id, hw, updated_at) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(date, student_id) DO UPDATE SET hw = excluded.hw, updated_at = excluded.updated_at`).bind(date, s.id, s.class_id, hw, t.stamp),
  ]);
  ctx.waitUntil(refreshIfExists(env, date).catch(() => {}));
  return { ok: true, student, at, hw };
}
async function scanUndo(env, body, ctx) {
  const date = kstNow().date;
  const kind = ['arrive', 'leave', 'homework'].includes(body.kind) ? body.kind : null;
  const sid = Number(body.student_id);
  if (!kind || !sid) throw bad('지울 기록을 찾을 수 없어요');
  const prev = await first(env, 'SELECT hw, created_at FROM scans WHERE date = ? AND student_id = ? AND kind = ?', date, sid, kind);
  if (!prev) return { ok: true };
  const stmts = [env.DB.prepare('DELETE FROM scans WHERE date = ? AND student_id = ? AND kind = ?').bind(date, sid, kind)];
  // 등원 기록을 지우면 스캔으로 넣은 출석·지각도 비우기 (선생님이 나중에 직접 바꿨으면 그대로)
  if (kind === 'arrive') stmts.push(env.DB.prepare("UPDATE days SET att = '' WHERE date = ? AND student_id = ? AND att IN ('present', 'late') AND reason = '' AND att_at = ?").bind(date, sid, prev.created_at));
  // 스캔으로 넣은 숙제 결과가 그대로면 숙제 칸도 비우기
  if (kind === 'homework') stmts.push(env.DB.prepare("UPDATE days SET hw = '' WHERE date = ? AND student_id = ? AND hw = ?").bind(date, sid, prev.hw));
  await env.DB.batch(stmts);
  ctx.waitUntil(refreshIfExists(env, date).catch(() => {}));
  return { ok: true };
}

async function saveAttendance(env, me, body, ctx) {
  const date = String(body.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw bad('날짜가 올바르지 않아요');
  const s = await assertStudent(env, me, body.student_id);
  const att = ['present', 'late', 'absent', ''].includes(body.att) ? body.att : undefined;
  const reason = body.reason !== undefined ? String(body.reason || '') : undefined;
  const stamp = kstNow().stamp;
  const prev = await first(env, 'SELECT att, reason FROM days WHERE date = ? AND student_id = ?', date, s.id);
  const newAtt = att !== undefined ? att : prev ? prev.att : '';
  const newReason = reason !== undefined ? reason : prev ? prev.reason : '';
  await run(env, `INSERT INTO days (date, student_id, class_id, att, reason, att_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(date, student_id) DO UPDATE SET att = excluded.att, reason = excluded.reason,
    att_at = CASE WHEN days.att = excluded.att THEN days.att_at ELSE excluded.att_at END, updated_at = excluded.updated_at`,
  date, s.id, s.class_id, newAtt, newReason, stamp, stamp);
  if (newAtt && !newReason && (!prev || prev.att !== newAtt)) ctx.waitUntil(attendanceAlert(env, s.id, date, newAtt).catch(() => {}));
  ctx.waitUntil(refreshIfExists(env, date).catch(() => {}));
  return { ok: true, saved_at: stamp };
}

async function attendanceAll(env, me, body, ctx) {
  if (!(await teacherOwnsClass(env, me, body.class_id))) throw new HttpError(403, '내 반이 아니에요');
  const date = String(body.date);
  const students = await all(env, 'SELECT id FROM students WHERE class_id = ? AND deleted = 0', Number(body.class_id));
  const stamp = kstNow().stamp;
  const changed = [];
  for (const st of students) {
    const d = await first(env, 'SELECT att, reason FROM days WHERE date = ? AND student_id = ?', date, st.id);
    if (d && (d.att || d.reason)) continue; // 아직 체크 안 한 학생만
    await run(env, `INSERT INTO days (date, student_id, class_id, att, att_at, updated_at) VALUES (?, ?, ?, 'present', ?, ?)
      ON CONFLICT(date, student_id) DO UPDATE SET att = 'present', att_at = excluded.att_at, updated_at = excluded.updated_at`, date, st.id, Number(body.class_id), stamp, stamp);
    changed.push(st.id);
  }
  ctx.waitUntil((async () => { for (const id of changed) await attendanceAlert(env, id, date, 'present').catch(() => {}); await refreshIfExists(env, date); })().catch(() => {}));
  return { ok: true, changed };
}

async function saveRecord(env, me, body, ctx) {
  const date = String(body.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw bad('날짜가 올바르지 않아요');
  const classId = Number(body.class_id);
  if (!(await teacherOwnsClass(env, me, classId))) throw new HttpError(403, '내 반이 아니에요');
  const stamp = kstNow().stamp;
  const stmts = [];
  // 오늘 한 진도표 (요일 바꿈·둘 다·추가 학습)
  const onKeys = Array.isArray(body.tracks_on) ? body.tracks_on.map(String).filter((k) => /^(?:m|\d+|x)$/.test(k)) : null;
  if (onKeys) {
    stmts.push(env.DB.prepare(`INSERT INTO track_days (date, class_id, keys, updated_at) VALUES (?, ?, ?, ?)
      ON CONFLICT(date, class_id) DO UPDATE SET keys = excluded.keys, updated_at = excluded.updated_at`).bind(date, classId, JSON.stringify(onKeys), stamp));
    // 끈 진도표의 오늘 기록은 지우기 (진도가 앞으로 넘어가지 않게)
    const targets = (await all(env, "SELECT target FROM logs WHERE date = ? AND class_id = ? AND target LIKE 'c%'", date, classId)).map((r) => r.target);
    for (const t of targets) { const key = t.includes('t') ? t.split('t')[1] : 'm'; if (!onKeys.includes(key)) stmts.push(env.DB.prepare('DELETE FROM logs WHERE date = ? AND target = ?').bind(date, t)); }
    if (!onKeys.includes('x')) stmts.push(env.DB.prepare('DELETE FROM logs WHERE date = ? AND target = ?').bind(date, `c${classId}tx`));
  }
  // 학생별 오늘 한 교재 (개별 진도 학생)
  const allowed = new Set((await all(env, 'SELECT id FROM students WHERE class_id = ?', classId)).map((r) => r.id));
  const stuOn = {};
  for (const [sid, keys] of Object.entries(body.student_tracks_on || {})) {
    if (!allowed.has(Number(sid)) || !Array.isArray(keys)) continue;
    const k = keys.map(String).filter((x) => /^(?:m|\d+|x)$/.test(x));
    stuOn[Number(sid)] = k;
    stmts.push(env.DB.prepare(`INSERT INTO track_days (date, class_id, keys, updated_at) VALUES (?, ?, ?, ?)
      ON CONFLICT(date, class_id) DO UPDATE SET keys = excluded.keys, updated_at = excluded.updated_at`).bind(date, -Number(sid), JSON.stringify(k), stamp));
    const ts = (await all(env, 'SELECT target FROM logs WHERE date = ? AND (target = ? OR target LIKE ?)', date, `s${sid}`, `s${sid}t%`)).map((r) => r.target);
    for (const t of ts) { const key = t.includes('t') ? t.split('t')[1] : 'm'; if (!k.includes(key)) stmts.push(env.DB.prepare('DELETE FROM logs WHERE date = ? AND target = ?').bind(date, t)); }
  }
  for (const l of body.logs || []) {
    if (!/^[cs]\d+(?:t(?:\d+|x))?$/.test(String(l.target))) continue;
    const owner = Number(String(l.target).slice(1).split('t')[0]);
    const key = l.target.includes('t') ? l.target.split('t')[1] : 'm';
    if (l.target.startsWith('c')) { if (owner !== classId) continue; if (onKeys && !onKeys.includes(key)) continue; }
    else { if (!allowed.has(owner)) continue; const sk = stuOn[owner]; if (sk && !sk.includes(key)) continue; }
    if (/tx$/.test(l.target) && !String(l.today || '').trim() && !String(l.homework || '').trim()) continue;
    stmts.push(env.DB.prepare(`INSERT INTO logs (date, target, class_id, curriculum_id, lesson_id, seq, today, next, homework, repeat, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(date, target) DO UPDATE SET class_id = excluded.class_id,
      curriculum_id = excluded.curriculum_id, lesson_id = excluded.lesson_id, seq = excluded.seq, today = excluded.today,
      next = excluded.next, homework = excluded.homework, repeat = excluded.repeat, updated_at = excluded.updated_at`)
      .bind(date, l.target, classId, l.curriculum_id || null, l.lesson_id || null, l.seq ?? null,
        String(l.today || ''), String(l.next || ''), String(l.homework || ''), l.repeat ? 1 : 0, stamp));
  }
  for (const s of body.students || []) {
    if (!allowed.has(Number(s.id))) continue;
    stmts.push(env.DB.prepare(`INSERT INTO days (date, student_id, class_id, hw, comment, updated_at) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(date, student_id) DO UPDATE SET hw = CASE WHEN excluded.hw = '' AND EXISTS (SELECT 1 FROM scans x WHERE x.date = days.date AND x.student_id = days.student_id AND x.kind = 'homework') THEN days.hw ELSE excluded.hw END,
      comment = excluded.comment, updated_at = excluded.updated_at`)
      .bind(date, Number(s.id), classId, ['done', 'partial', 'missing', ''].includes(s.hw) ? s.hw : '', String(s.comment || ''), stamp));
    // 시험 점수: 화면에 있는 그대로 다시 저장 (지운 시험은 빠지게)
    if (Array.isArray(s.tests)) {
      stmts.push(env.DB.prepare('DELETE FROM tests WHERE date = ? AND student_id = ?').bind(date, Number(s.id)));
      for (const t of s.tests.slice(0, 10)) {
        const kind = String(t.kind || '').trim().slice(0, 30);
        if (!kind) continue;
        const num = (v) => (v === '' || v == null || isNaN(Number(v)) ? null : Number(v));
        stmts.push(env.DB.prepare('INSERT OR REPLACE INTO tests (date, student_id, kind, correct, total, result, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .bind(date, Number(s.id), kind, t.result === 'nostudy' ? null : num(t.correct), num(t.total), ['good', 'retest', 'nostudy'].includes(t.result) ? t.result : '', stamp));
      }
    }
  }
  if (stmts.length) await env.DB.batch(stmts);
  ctx.waitUntil(refreshIfExists(env, date).catch(() => {}));
  return { ok: true, saved_at: stamp };
}

async function setStudentCurriculum(env, me, body) {
  await assertStudent(env, me, body.student_id);
  const sid = Number(body.student_id);
  // 오늘만 개별 수업 (그날만 학생 진도로 적고, 다음 수업부터는 다시 반 진도)
  if (body.solo_today != null) {
    const date = String(body.date || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw bad('날짜가 올바르지 않아요');
    if (body.solo_today) {
      await run(env, 'INSERT INTO solo_days (date, student_id, updated_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING', date, sid, kstNow().stamp);
      if (body.curriculum_id !== undefined) await run(env, 'UPDATE students SET curriculum_id = COALESCE(curriculum_id, ?), start_seq = CASE WHEN curriculum_id IS NULL THEN ? ELSE start_seq END WHERE id = ?', body.curriculum_id || null, body.start_seq ?? null, sid);
    } else {
      await run(env, 'DELETE FROM solo_days WHERE date = ? AND student_id = ?', date, sid);
      await run(env, "DELETE FROM logs WHERE date = ? AND (target = ? OR target LIKE ?)", date, `s${sid}`, `s${sid}t%`);
      await run(env, 'DELETE FROM track_days WHERE date = ? AND class_id = ?', date, -sid);
    }
    return { ok: true };
  }
  // 개별 진도 켜기/끄기
  if (body.solo != null) { await run(env, 'UPDATE students SET solo = ? WHERE id = ?', body.solo ? 1 : 0, sid); if (body.curriculum_id === undefined) return { ok: true }; }
  // 교재 하나 더 / 빼기
  if (body.add_track) {
    const s = await first(env, 'SELECT tracks FROM students WHERE id = ?', sid);
    const list = parseTracks(s && s.tracks);
    const key = String(Math.max(1, ...list.map((t) => Number(t.key))) + 1);
    const cid = Number(body.add_track.curriculum_id);
    if (!cid) throw bad('교재를 골라 주세요');
    const L = await first(env, 'SELECT MIN(seq) AS s FROM lessons WHERE curriculum_id = ?', cid);
    list.push({ key, curriculum_id: cid, start_seq: body.add_track.start_seq ?? (L ? L.s : null), days: String(body.add_track.days || '') });
    await run(env, 'UPDATE students SET tracks = ? WHERE id = ?', JSON.stringify(list), sid);
    return { ok: true, key };
  }
  if (body.remove_track) {
    const s = await first(env, 'SELECT tracks FROM students WHERE id = ?', sid);
    const list = parseTracks(s && s.tracks).filter((t) => t.key !== String(body.remove_track));
    await run(env, 'UPDATE students SET tracks = ? WHERE id = ?', JSON.stringify(list), sid);
    if (body.date) await run(env, 'DELETE FROM logs WHERE date = ? AND target = ?', body.date, `s${sid}t${body.remove_track}`);
    return { ok: true };
  }
  const cur = body.curriculum_id ? await first(env, 'SELECT id, course_id FROM curricula WHERE id = ?', Number(body.curriculum_id)) : null;
  await run(env, 'UPDATE students SET curriculum_id = ?, start_seq = ?, course_id = COALESCE(?, course_id) WHERE id = ?',
    cur ? cur.id : null, body.start_seq === '' || body.start_seq == null ? null : Number(body.start_seq), cur ? cur.course_id : null, Number(body.student_id));
  // 오늘 이미 저장된 기록이 다른 진도표라면 지워서 새 진도표로 다시 채워지게
  if (body.date) await run(env, 'DELETE FROM logs WHERE date = ? AND target = ? AND (curriculum_id IS NULL OR curriculum_id != ?)', body.date, `s${Number(body.student_id)}`, cur ? cur.id : -1);
  return { ok: true };
}

// ───────── 숙제 현황 ─────────
async function homework(env, me, url) {
  const date = url.searchParams.get('date') || kstNow().date;
  const ctx = await buildDay(env, date, { teacherId: me.role === 'teacher' ? me.id : null });
  const msgs = await all(env, "SELECT student_id, kind, status, sent_at, checked, error FROM messages WHERE ref = ? AND kind IN ('daily','missing')", date);
  const mMap = new Map(msgs.map((m) => [`${m.kind}|${m.student_id}`, m]));
  const dow = dowOf(date);
  const weekFrom = addDays(date, -((dow + 6) % 7));
  const monthFrom = date.slice(0, 8) + '01';
  const d30 = addDays(date, -29);
  const from = [weekFrom, monthFrom, d30].sort()[0];
  const rows = await all(env, `SELECT student_id,
      SUM(CASE WHEN date >= ? AND hw = 'missing' THEN 1 ELSE 0 END) AS w_m, SUM(CASE WHEN date >= ? AND hw = 'partial' THEN 1 ELSE 0 END) AS w_p,
      SUM(CASE WHEN date >= ? AND hw = 'missing' THEN 1 ELSE 0 END) AS m_m, SUM(CASE WHEN date >= ? AND hw = 'partial' THEN 1 ELSE 0 END) AS m_p,
      SUM(CASE WHEN date >= ? AND hw = 'missing' THEN 1 ELSE 0 END) AS d_m, SUM(CASE WHEN date >= ? AND hw = 'partial' THEN 1 ELSE 0 END) AS d_p
    FROM days WHERE date >= ? AND date <= ? GROUP BY student_id`, weekFrom, weekFrom, monthFrom, monthFrom, d30, d30, from, date);
  const acc = new Map(rows.map((r) => [r.student_id, r]));
  return {
    date,
    classes: ctx.classes.map((c) => ({
      id: c.id, name: c.name, type: c.type, course_id: c.course_id, time: c.time,
      prevHomework: c.progress ? c.progress.prevHomework : '',
      students: c.students.map((s) => ({
        id: s.id, name: s.name, att: s.day.att, reason: s.day.reason, hw: s.day.hw, tests: s.tests || [],
        prevHomework: s.solo && s.progress ? s.progress.prevHomework : (c.progress ? c.progress.prevHomework : ''), solo: !!s.solo,
        daily: mMap.get(`daily|${s.id}`) || null, missing: mMap.get(`missing|${s.id}`) || null,
        acc: acc.get(s.id) || { w_m: 0, w_p: 0, m_m: 0, m_p: 0, d_m: 0, d_p: 0 },
      })),
    })),
  };
}

// ───────── 학부모 메시지 ─────────
async function listMessages(env, me, url) {
  const kind = url.searchParams.get('kind') || 'daily';
  let ref = url.searchParams.get('ref') || kstNow().date;
  if (REPORT_KIND[kind]) ref = periodOfKind(await getSettings(env), REPORT_KIND[kind], ref).ref;
  const exists = await first(env, 'SELECT id FROM messages WHERE kind = ? AND ref = ? LIMIT 1', kind, ref);
  if (exists && !REPORT_KIND[kind]) await generate(env, kind, ref); // 열 때마다 가장 최근 수업 기록으로 다시 맞추기 (성장 리포트는 "미리보기 다시 만들기"로)
  const vis = await visibleStudentIds(env, me);
  const rows = await all(env, `SELECT m.*, s.name AS student_name, s.phone, s.msg_style, c.name AS class_name, c.course_id, c.id AS class_id
    FROM messages m LEFT JOIN students s ON s.id = m.student_id LEFT JOIN classes c ON c.id = s.class_id
    WHERE m.kind = ? AND m.ref = ? ORDER BY c.sort, c.name, s.name`, kind, ref);
  const settings = await getSettings(env);
  const only = settings.kakao.only !== false;
  const ovr = await all(env, 'SELECT message_id, comment FROM msg_overrides WHERE message_id IN (SELECT value FROM json_each(?))', JSON.stringify(rows.map((r) => r.id)));
  const oMap = new Map(ovr.map((o) => [o.message_id, o.comment]));
  const list = rows.filter((r) => !vis || vis.has(r.student_id)).map((r) => {
    let vars = {}; try { vars = JSON.parse(r.vars || '{}'); } catch { /* */ }
    const override = oMap.has(r.id) ? oMap.get(r.id) : null;
    const baseComment = kind === 'weekly' || kind === 'monthly' ? (vars.코멘트 || '') : (vars.선생님한마디 || '');
    vars = applyOverride(vars, override);
    const hasPhoto = !!vars.사진링크;
    if (r.photo_off) vars.사진링크 = '';
    const item = r.edited && !only ? { kakao: null, style: 'sms' } : buildSendItem(settings, kind, r.id, r.phone, r.text, vars, r.msg_style);
    return {
      comment: override != null ? override : baseComment, overridden: override != null, noTemplate: only && !item.kakao,
      has_photo: hasPhoto, photo_off: !!r.photo_off, photo_tpl: item.kakao && item.kakao.templateId && (settings.kakao.templates || []).some((t) => t.kind === 'daily_photo' && t.templateId === item.kakao.templateId),
      id: r.id, student_id: r.student_id, student_name: r.student_name, class_name: r.class_name, class_id: r.class_id, course_id: r.course_id,
      text: r.text, edited: r.edited, checked: r.checked, locked: r.locked, note: r.note, status: r.status,
      sent_at: r.sent_at, error: r.error, channel: r.channel, phone: r.phone,
      via: item.kakao ? (item.style === 'cushion' ? '알림톡 쿠션형' : '알림톡 기본형') : '문자',
      kakaoPreview: item.kakao ? renderTemplate((settings.kakao.templates || []).find((t) => t.templateId === item.kakao.templateId)?.text || '', vars, 'kakao') : '',
    };
  });
  if (REPORT_KIND[kind]) {
    const reps = await all(env, 'SELECT id, student_id, status, source, error, edited, viewed_at FROM reports WHERE kind = ? AND ref = ?', REPORT_KIND[kind], ref);
    const rMap = new Map(reps.map((r) => [r.student_id, r]));
    for (const m of list) { const r = rMap.get(m.student_id); if (r) Object.assign(m, { report_id: r.id, report_status: r.status, report_source: r.source, report_error: r.error, report_edited: !!r.edited, report_viewed: r.viewed_at }); }
  }
  return { kind, ref, generated: !!exists, list, kakaoOnly: only };
}

// ───────── 학습 평가 (일일) ─────────
async function evalsGet(env, me, url) {
  const date = String(url.searchParams.get('date') || kstNow().date);
  const classId = Number(url.searchParams.get('class_id'));
  if (!(await teacherOwnsClass(env, me, classId))) throw new HttpError(403, '내 반이 아니에요');
  const settings = await getSettings(env);
  const ctx = await buildDay(env, date, { classId, allDays: true });
  const cls = ctx.classes[0];
  if (!cls) throw bad('반을 찾을 수 없어요');
  const students = cls.students.map((s) => {
    const p = (s.solo ? s.progress : cls.progress) || {};
    const cur = ctx.curricula.get(p.curriculum_id || (s.solo ? s.curriculum_id : cls.curriculum_id));
    const tr = s.solo ? s.tracks : cls.tracks;
    const books = tr ? tr.filter((t) => t.on && t.name && !t.free).map((t) => t.name).join(', ') : '';
    return {
      id: s.id, name: s.name, att: ATT_LABEL[s.day.att] || '', reason: s.day.reason || '', hw: HW_LABEL[s.day.hw] || '',
      tests: testText(s.tests), comment: s.day.comment || '', book: books || (cur ? cur.name : ''), planned: p.today || '', next: p.next || '',
    };
  });
  const d = await evalDay(env, settings, classId, date, students);
  const pamus = await pamusDay(env, classId, date, students.map((s) => s.id));
  return { date, class: { id: cls.id, name: cls.name, time: cls.time }, students, noteFields: NOTE_FIELDS, ...d, pamus };
}

// ───────── 주간 성장 리포트 ─────────
async function reportRow(env, me, id) {
  const r = await first(env, 'SELECT r.*, s.name AS student_name FROM reports r LEFT JOIN students s ON s.id = r.student_id WHERE r.id = ?', Number(id));
  if (!r) throw bad('리포트를 찾을 수 없어요');
  await assertStudent(env, me, r.student_id);
  return r;
}
async function reportGet(env, me, url) {
  const r = await reportRow(env, me, url.searchParams.get('id'));
  const settings = await getSettings(env);
  const facts = JSON.parse(r.facts || '{}');
  const c = contentOf(r) || cleanContent(ruleWrite(facts));
  if (!r.edited) c.home_tips = homeShown(facts, c); // 직접 수정 칸에 리포트에 보이는 가정 부탁 그대로
  const works = facts.period ? await worksForReport(env, r.student_id, facts.period.from, facts.period.to) : [];
  let plan = await planFor(env, r.student_id, r.kind, r.ref, settings);
  if (r.edited) plan = null; // 직접 고친 리포트는 고친 '학습 예정' 그대로
  const ext = facts.period ? await extTestsFor(env, r.student_id, facts.period.from, facts.period.to) : [];
  const base = String(settings.base_url || '').replace(/\/+$/, '');
  return {
    id: r.id, student: r.student_name, student_id: r.student_id, kind: r.kind, ref: r.ref, status: r.status, source: r.source, model: r.model, error: r.error, edited: !!r.edited,
    viewed_at: r.viewed_at, link: base ? `${base}/r/${r.token}` : `/r/${r.token}`, content: plan ? { ...c, next_week: [...planText(plan), c.next_week].filter(Boolean).join('\n') } : c, // 직접 수정 칸에 보이는 그대로
    ext, unit: facts.period ? facts.period.unit : '', period: facts.period ? { from: facts.period.from, to: facts.period.to } : null,
    text: reportText(settings, facts, c, plan, ext, !!r.edited), html: reportHtml(settings, r, facts, c, { noTools: true, works, plan, ext, workSrc: (w) => `/api/works/${w.id}/img` }),
  };
}
async function reportEdit(env, me, body) {
  const r = await reportRow(env, me, body.id);
  const c = body.reset ? null : JSON.stringify(cleanContent(body.content || {}));
  await run(env, 'UPDATE reports SET edited = ?, updated_at = ? WHERE id = ?', c, kstNow().stamp, r.id);
  return { ok: true, saved_at: kstNow().stamp };
}
async function reportRegenerate(env, me, body) {
  const r = await reportRow(env, me, body.id);
  await run(env, "UPDATE reports SET edited = NULL, status = 'queued', tries = 0 WHERE id = ?", r.id);
  await processQueue(env, { id: r.id });
  if (MSG_KIND[r.kind]) await generate(env, MSG_KIND[r.kind], r.ref);
  return { ok: true };
}
async function reportProcess(env, body) {
  const kind = ['growth1', 'growth_m', 'growth_q'].includes(body.kind) ? body.kind : 'growth';
  const settings = await getSettings(env);
  const ref = periodOfKind(settings, REPORT_KIND[kind], String(body.ref || kstNow().date)).ref;
  // 학생 기록 모으기는 "리포트 만들기·미리보기 다시 만들기"에서 20명씩 나눠서 해요. 여기서는 AI 쓰기만 (서버 한도 503 방지)
  // 보고 있는 화면(종류·기간)의 리포트만 써요 — 다른 기간에 밀린 리포트 때문에 숫자가 안 줄던 문제
  if (body.requeue && body.class_id) {
    // 반 계획을 고친 뒤 그 반 리포트를 다시 AI로 (승인·발송 전, 직접 고치지 않은 것만)
    await run(env, "UPDATE reports SET status = 'queued', tries = 0, error = NULL WHERE kind = ? AND ref = ? AND status = 'ready' AND (edited IS NULL OR edited = '') AND student_id IN (SELECT id FROM students WHERE class_id = ? AND deleted = 0) AND student_id NOT IN (SELECT student_id FROM messages m WHERE m.kind = ? AND m.ref = reports.ref AND (m.checked = 1 OR m.status IN ('sent', 'sending')))", REPORT_KIND[kind], ref, Number(body.class_id), kind);
    const left = await first(env, "SELECT COUNT(*) AS n FROM reports WHERE kind = ? AND ref = ? AND status = 'queued'", REPORT_KIND[kind], ref);
    return { ok: true, left: left ? left.n : 0 };
  }
  if (body.requeue) {
    // 기록만으로 정리한 리포트(승인·발송 전, 직접 고치지 않은 것)를 다시 AI 쓰기 줄에 세우기
    const r = await run(env, "UPDATE reports SET status = 'queued', tries = 0, error = NULL WHERE kind = ? AND ref = ? AND status = 'ready' AND source = 'rule' AND (edited IS NULL OR edited = '') AND student_id NOT IN (SELECT student_id FROM messages m WHERE m.kind = ? AND m.ref = reports.ref AND (m.checked = 1 OR m.status IN ('sent', 'sending')))", REPORT_KIND[kind], ref, kind);
    const left = await first(env, "SELECT COUNT(*) AS n FROM reports WHERE kind = ? AND ref = ? AND status = 'queued'", REPORT_KIND[kind], ref);
    return { ok: true, left: left ? left.n : 0 };
  }
  if (!body.cont) await removeSkipped(env, settings, REPORT_KIND[kind], ref).catch(() => 0); // 중등부 등 뺄 학생 것은 먼저 지우기
  const done = await processQueue(env, body.fast ? { limit: 15, settings, kind: REPORT_KIND[kind], ref, fast: true } : { limit: 4, parallel: 4, settings, kind: REPORT_KIND[kind], ref });
  for (const d of done) await generate(env, d.kind, d.ref, { settings, noEnsure: true, onlyStudents: new Set(d.ids) });
  const left = await first(env, "SELECT COUNT(*) AS n FROM reports WHERE kind = ? AND ref = ? AND status = 'queued'", REPORT_KIND[kind], ref);
  return { ok: true, left: left ? left.n : 0 };
}

async function checkMessages(env, me, body) {
  if (body.set && typeof body.set === 'object') {
    // { set: { 메시지id: 1/0, ... } } — 화면에서 바꾼 체크 상태를 한 번에
    const on = [], off = [];
    for (const [id, v] of Object.entries(body.set)) (v ? on : off).push(Number(id));
    if (on.length) await checkMessages(env, me, { ids: on, checked: 1 });
    if (off.length) await checkMessages(env, me, { ids: off, checked: 0 });
    return { ok: true, saved_at: kstNow().stamp };
  }
  const vis = await visibleStudentIds(env, me);
  const ids = (body.ids || []).map(Number);
  const rows = await all(env, 'SELECT id, student_id FROM messages WHERE id IN (SELECT value FROM json_each(?))', JSON.stringify(ids));
  const ok = rows.filter((r) => !vis || vis.has(r.student_id)).map((r) => r.id);
  if (ok.length) await run(env, 'UPDATE messages SET checked = ?, user_set = 1 WHERE id IN (SELECT value FROM json_each(?))', body.checked ? 1 : 0, JSON.stringify(ok));
  return { ok: true, count: ok.length };
}

async function editMessage(env, me, body) {
  const m = await first(env, 'SELECT id, student_id FROM messages WHERE id = ?', Number(body.id));
  if (!m) throw bad('메시지를 찾을 수 없어요');
  const vis = await visibleStudentIds(env, me);
  if (vis && !vis.has(m.student_id)) throw new HttpError(403, '내 반 학생이 아니에요');
  await run(env, 'UPDATE messages SET text = ?, edited = 1, updated_at = ? WHERE id = ?', String(body.text || ''), kstNow().stamp, m.id);
  return { ok: true, saved_at: kstNow().stamp };
}

/** 알림톡 전용: 메시지마다 "선생님 한마디"만 고치기 (승인된 문구 안의 그 칸에 들어가요) */
async function overrideMessage(env, me, body) {
  const m = await first(env, 'SELECT id, student_id FROM messages WHERE id = ?', Number(body.id));
  if (!m) throw bad('메시지를 찾을 수 없어요');
  const vis = await visibleStudentIds(env, me);
  if (vis && !vis.has(m.student_id)) throw new HttpError(403, '내 반 학생이 아니에요');
  if (body.reset) await run(env, 'DELETE FROM msg_overrides WHERE message_id = ?', m.id);
  else await run(env, 'INSERT INTO msg_overrides (message_id, comment, updated_at) VALUES (?, ?, ?) ON CONFLICT(message_id) DO UPDATE SET comment = excluded.comment, updated_at = excluded.updated_at',
    m.id, String(body.comment || '').slice(0, 500), kstNow().stamp);
  return { ok: true, saved_at: kstNow().stamp };
}

async function restoreMessage(env, me, body) {
  const m = await first(env, 'SELECT * FROM messages WHERE id = ?', Number(body.id));
  if (!m) throw bad('메시지를 찾을 수 없어요');
  const vis = await visibleStudentIds(env, me);
  if (vis && !vis.has(m.student_id)) throw new HttpError(403, '내 반 학생이 아니에요');
  await run(env, 'UPDATE messages SET edited = 0 WHERE id = ?', m.id);
  await generate(env, m.kind, m.ref);
  return { ok: true };
}

async function sendNow(env, me, body) {
  const pol = (await getSettings(env)).send_policy || {};
  if (pol.director_only !== false && me.role !== 'director') throw new HttpError(403, '알림톡은 원장님이 확인하고 보내요. 체크만 해 두시면 돼요.');
  const vis = await visibleStudentIds(env, me);
  const rows = await all(env, 'SELECT id, student_id FROM messages WHERE id IN (SELECT value FROM json_each(?))', JSON.stringify((body.ids || []).map(Number)));
  const ids = rows.filter((r) => !vis || vis.has(r.student_id)).map((r) => r.id);
  return sendMessages(env, ids, { resend: !!body.resend });
}

// ───────── 보낸 내역 ─────────
async function sentHistory(env, me, url) {
  const to = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('to') || '') ? url.searchParams.get('to') : kstNow().date;
  const from = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('from') || '') ? url.searchParams.get('from') : addDays(to, -6);
  const vis = await visibleStudentIds(env, me);
  const settings = await getSettings(env);
  const rows = await all(env, `SELECT m.*, s.name AS student_name, s.phone, s.msg_style, c.name AS class_name FROM messages m
    LEFT JOIN students s ON s.id = m.student_id LEFT JOIN classes c ON c.id = s.class_id
    WHERE m.sent_at IS NOT NULL AND m.sent_at >= ? AND m.sent_at <= ? ORDER BY m.sent_at DESC LIMIT 1000`, `${from} 00:00:00`, `${to} 23:59:59`);
  const failedRows = await all(env, `SELECT m.*, s.name AS student_name, s.phone, s.msg_style, c.name AS class_name FROM messages m
    LEFT JOIN students s ON s.id = m.student_id LEFT JOIN classes c ON c.id = s.class_id
    WHERE m.status = 'failed' AND m.attempts > 0 AND m.ref >= ? AND m.ref <= ? ORDER BY m.ref DESC LIMIT 300`, from, to).catch(() => []);
  const seen = new Set();
  const list = [];
  for (const r of [...rows, ...failedRows]) {
    if (seen.has(r.id) || (vis && !vis.has(r.student_id))) continue;
    seen.add(r.id);
    let vars = {}; try { vars = JSON.parse(r.vars || '{}'); } catch { /* */ }
    if (r.photo_off) vars.사진링크 = '';
    const item = buildSendItem(settings, r.kind, r.id, r.phone, r.text, vars, r.msg_style);
    const tpl = item.kakao ? (settings.kakao.templates || []).find((t) => t.templateId === item.kakao.templateId) : null;
    list.push({ id: r.id, kind: r.kind, kind_label: KIND_LABELS[r.kind] || r.kind, ref: r.ref, student: r.student_name, class_name: r.class_name || '',
      phone: String(r.phone || '').replace(/(\d{3})(\d{3,4})(\d{4})/, '$1-****-$3'), status: r.status, sent_at: r.sent_at || r.updated_at, error: r.error || '', channel: r.channel || '',
      text: tpl ? renderTemplate(tpl.text, vars, 'kakao') : r.text });
  }
  list.sort((a, b) => String(b.sent_at).localeCompare(String(a.sent_at)));
  return { from, to, list };
}

// ───────── 관리 (원장) ─────────
async function adminData(env) {
  const settings = await getSettings(env);
  const { director_pw, director_salt, ...safe } = settings;
  const teachers = await all(env, 'SELECT id, name, active, sort, (pw IS NOT NULL) AS has_pw FROM teachers ORDER BY active DESC, sort, name');
  const classes = await all(env, 'SELECT * FROM classes WHERE deleted = 0 ORDER BY sort, name');
  const students = await all(env, 'SELECT id, name, class_id, phone, course_id, curriculum_id, start_seq, code, msg_style, solo, tracks, cur_days, card_no FROM students WHERE deleted = 0 ORDER BY name');
  return {
    settings: safe, teachers, classes, students,
    solapi: solapiStatus(env), r2: r2Ready(env), ai: !!env.AI,
    defaults: { sms: DEFAULT_SMS, kakao: RECOMMENDED_KAKAO, kinds: KIND_LABELS, basicOnly: BASIC_ONLY_KINDS, cushionLabels: CUSHION_LABELS, cushions: DEFAULT_SETTINGS.cushions },
  };
}

const SETTING_KEYS = new Set(['academy', 'base_url', 'director_phone', 'academy_phone', 'hw_buttons', 'reasons', 'schedule', 'att_alerts', 'sms_templates', 'cushions', 'kakao', 'tests', 'eval', 'growth', 'send_policy']);
async function saveSetting(env, body) {
  if (!SETTING_KEYS.has(body.key)) throw bad('바꿀 수 없는 설정이에요');
  let value = body.value;
  const warnings = [];
  if (body.key === 'sms_templates') {
    for (const [k, v] of Object.entries(value || {})) if (/#\{/.test(v)) warnings.push(`${KIND_LABELS[k] || k}: #{…} 칸은 알림톡용이에요. "발송 방식"의 알림톡 칸에 넣어 주세요.`);
  }
  if (body.key === 'eval') {
    const items = (value.items || []).map((i) => ({ id: String(i.id || randomToken(6)).slice(0, 20), name: String(i.name || '').trim().slice(0, 40), group: i.group === 'attitude' ? 'attitude' : 'area' })).filter((i) => i.name);
    const byClass = {};
    for (const [k, v] of Object.entries(value.byClass || {})) if (Array.isArray(v) && v.length) byClass[String(Number(k))] = v.map(String).filter((id) => items.some((i) => i.id === id));
    value = { items, byClass };
  }
  if (body.key === 'send_policy') {
    value = { director_only: value.director_only !== false, copy: ['off', 'sample', 'all'].includes(value.copy) ? value.copy : 'sample' };
  }
  if (body.key === 'growth') {
    const hm = (v, d) => (/^\d{2}:\d{2}$/.test(String(v)) ? String(v) : d);
    value = { on: value.on !== false, day: Math.min(6, Math.max(0, Number(value.day ?? 6))), pre: value.pre ? hm(value.pre, '') : '', gen: hm(value.gen, '00:00'), send: hm(value.send, '12:00'),
      auto: value.auto !== false, model: String(value.model || '@cf/google/gemma-4-26b-a4b-it').slice(0, 80), per_tick: Math.min(10, Math.max(1, Number(value.per_tick) || 3)),
      brand: String(value.brand || 'PAMUS ENGLISH').slice(0, 40), weeks: Number(value.weeks) === 1 ? 1 : 2,
      anchor: /^\d{4}-\d{2}-\d{2}$/.test(String(value.anchor)) ? String(value.anchor) : '2026-12-12',
      ...(Array.isArray(value.skip_classes) ? { skip_classes: value.skip_classes.map(Number).filter((x) => x > 0) } : {}) };
  }
  if (body.key === 'kakao') {
    value = { pfId: String(value.pfId || '').trim(), style: value.style === 'cushion' ? 'cushion' : 'basic',
      templates: (value.templates || []).map((t) => ({ uid: t.uid || randomToken(8), kind: t.kind, style: t.style === 'cushion' ? 'cushion' : 'basic',
        templateId: String(t.templateId || '').trim(), text: String(t.text || '').replace(/\r/g, ''), buttonUrl: String(t.buttonUrl || '').trim().slice(0, 300), approved: t.approved !== false })),
      only: value.only !== false };
  }
  await setSetting(env, body.key, value);
  return { ok: true, warnings };
}

async function saveTeacher(env, body) {
  if (body.delete) { await run(env, 'UPDATE teachers SET active = 0 WHERE id = ?', Number(body.id)); await run(env, 'DELETE FROM sessions WHERE teacher_id = ?', Number(body.id)); return { ok: true }; }
  const name = String(body.name || '').trim();
  if (!name) throw bad('이름을 적어 주세요');
  let id = Number(body.id) || 0;
  if (id) await run(env, 'UPDATE teachers SET name = ?, active = 1 WHERE id = ?', name, id);
  else id = (await run(env, 'INSERT INTO teachers (name) VALUES (?)', name)).meta.last_row_id;
  if (body.password) {
    if (String(body.password).length < 4) throw bad('비밀번호는 4자 이상으로 정해 주세요');
    const salt = randomToken(16);
    await run(env, 'UPDATE teachers SET pw = ?, salt = ? WHERE id = ?', await hashPassword(String(body.password), salt), salt, id);
    await run(env, 'DELETE FROM sessions WHERE teacher_id = ?', id);
  }
  return { ok: true, id };
}

async function saveDirectorPw(env, body) {
  if (String(body.password || '').length < 4) throw bad('비밀번호는 4자 이상으로 정해 주세요');
  const salt = randomToken(16);
  await setSetting(env, 'director_salt', salt);
  await setSetting(env, 'director_pw', await hashPassword(String(body.password), salt));
  return { ok: true };
}

async function saveCourse(env, body) {
  if (body.delete) { await run(env, 'UPDATE courses SET deleted = 1 WHERE id = ?', Number(body.id)); return { ok: true }; }
  const name = String(body.name || '').trim();
  if (!name) throw bad('과정 이름을 적어 주세요');
  if (body.id) { await run(env, 'UPDATE courses SET name = ?, sort = COALESCE(?, sort) WHERE id = ?', name, body.sort ?? null, Number(body.id)); return { ok: true, id: Number(body.id) }; }
  const max = await first(env, 'SELECT COALESCE(MAX(sort), 0) + 1 AS n FROM courses');
  return { ok: true, id: (await run(env, 'INSERT INTO courses (name, sort) VALUES (?, ?)', name, max.n)).meta.last_row_id };
}

async function saveClass(env, body) {
  if (body.delete) { await run(env, 'UPDATE classes SET deleted = 1 WHERE id = ?', Number(body.id)); return { ok: true }; }
  const name = String(body.name || '').trim();
  if (!name) throw bad('반 이름을 적어 주세요');
  const vals = [name, body.type === 'individual' ? 'individual' : 'group', String(body.days || ''), String(body.time || ''), String(body.room || ''),
    body.teacher_id ? Number(body.teacher_id) : null, body.course_id ? Number(body.course_id) : null,
    body.curriculum_id ? Number(body.curriculum_id) : null, body.start_seq === '' || body.start_seq == null ? null : Number(body.start_seq),
    String(body.cur_days || '').replace(/[^0-6,]/g, ''), JSON.stringify(parseTracks(JSON.stringify(body.tracks || [])))];
  if (body.id) {
    await run(env, 'UPDATE classes SET name=?, type=?, days=?, time=?, room=?, teacher_id=?, course_id=?, curriculum_id=?, start_seq=?, cur_days=?, tracks=? WHERE id=?', ...vals, Number(body.id));
    return { ok: true, id: Number(body.id) };
  }
  return { ok: true, id: (await run(env, 'INSERT INTO classes (name, type, days, time, room, teacher_id, course_id, curriculum_id, start_seq, cur_days, tracks) VALUES (?,?,?,?,?,?,?,?,?,?,?)', ...vals)).meta.last_row_id };
}

async function uniqueCode(env) {
  for (;;) {
    const code = randomToken(10);
    if (!(await first(env, 'SELECT id FROM students WHERE code = ?', code))) return code;
  }
}

async function saveStudent(env, body) {
  if (body.delete) { await run(env, 'UPDATE students SET deleted = 1 WHERE id = ?', Number(body.id)); return { ok: true }; }
  const name = String(body.name || '').trim();
  if (!name) throw bad('학생 이름을 적어 주세요');
  if (body.card_no !== undefined) await checkCardNo(env, body.card_no, body.id ? Number(body.id) : 0);
  const phone = normPhone(body.phone);
  const cls = body.class_id ? await first(env, 'SELECT id, course_id FROM classes WHERE id = ?', Number(body.class_id)) : null;
  const vals = [name, cls ? cls.id : null, phone, body.course_id ? Number(body.course_id) : (cls ? cls.course_id : null),
    body.curriculum_id ? Number(body.curriculum_id) : null, body.start_seq === '' || body.start_seq == null ? null : Number(body.start_seq),
    ['basic', 'cushion'].includes(body.msg_style) ? body.msg_style : ''];
  if (body.id) {
    await run(env, 'UPDATE students SET name=?, class_id=?, phone=?, course_id=?, curriculum_id=?, start_seq=?, msg_style=? WHERE id=?', ...vals, Number(body.id));
    if (body.solo != null || body.tracks != null) {
      await run(env, 'UPDATE students SET solo = COALESCE(?, solo), tracks = COALESCE(?, tracks), cur_days = COALESCE(?, cur_days) WHERE id = ?',
        body.solo == null ? null : (body.solo ? 1 : 0), body.tracks == null ? null : JSON.stringify(parseTracks(JSON.stringify(body.tracks))), body.cur_days == null ? null : String(body.cur_days).replace(/[^0-6,]/g, ''), Number(body.id));
    }
    if (body.card_no !== undefined) await setCardNo(env, Number(body.id), body.card_no);
    return { ok: true, id: Number(body.id) };
  }
  const code = await uniqueCode(env);
  const id = (await run(env, 'INSERT INTO students (name, class_id, phone, course_id, curriculum_id, start_seq, msg_style, code, created_at) VALUES (?,?,?,?,?,?,?,?,?)', ...vals, code, kstNow().stamp)).meta.last_row_id;
  if (body.card_no) await setCardNo(env, id, body.card_no);
  if (body.solo || body.tracks) await run(env, 'UPDATE students SET solo = ?, tracks = ?, cur_days = ? WHERE id = ?', body.solo ? 1 : 0, JSON.stringify(parseTracks(JSON.stringify(body.tracks || []))), String(body.cur_days || '').replace(/[^0-6,]/g, ''), id);
  return { ok: true, id };
}

// ───────── 학원증 바코드 번호 (숙제 앱과 같은 번호) ─────────
const normCard = (v) => String(v ?? '').replace(/\D/g, '');
async function checkCardNo(env, v, selfId) {
  const no = normCard(v);
  if (!no) return '';
  if (no.length !== 6) throw bad('학원증 번호는 숫자 6자리예요 (예: 100001)');
  const other = await first(env, 'SELECT id, name FROM students WHERE card_no = ? AND deleted = 0 AND id != ?', no, selfId || 0);
  if (other) throw bad(`${no}번은 이미 ${other.name} 학생 학원증 번호예요`);
  return no;
}
async function setCardNo(env, id, v) {
  await run(env, 'UPDATE students SET card_no = ? WHERE id = ?', normCard(v), id);
}

// 숙제 앱 학원증 번호를 이름(같은 이름이 둘 이상이면 반 이름까지)으로 찾아 넣기
async function matchCardNos(env, body) {
  const src = body.useHomework ? HOMEWORK_CARDS.map(([cls, name, no]) => ({ cls, name, no })) : (body.rows || []);
  const rows = src.map((r) => ({ cls: String(r.cls || r.class || '').trim(), name: String(r.name || '').trim(), no: normCard(r.no) }))
    .filter((r) => r.name && r.no.length === 6);
  const studs = await all(env, 'SELECT s.id, s.name, s.card_no, c.name AS cls FROM students s LEFT JOIN classes c ON c.id = s.class_id WHERE s.deleted = 0');
  const key = (x) => String(x || '').replace(/\s+/g, '').toLowerCase();
  const byName = new Map();
  for (const s of studs) { const k = key(s.name); if (!byName.has(k)) byName.set(k, []); byName.get(k).push(s); }
  const plan = new Map(); // student id -> no
  const unmatched = [], ambiguous = [];
  for (const r of rows) {
    let c = byName.get(key(r.name)) || [];
    if (c.length > 1) { const f = c.filter((s) => key(s.cls) === key(r.cls)); if (f.length) c = f; }
    if (!c.length) { unmatched.push(r); continue; }
    if (c.length > 1) { ambiguous.push(r); continue; }
    plan.set(c[0].id, r.no);
  }
  const preview = !!body.preview;
  let changed = 0, same = 0;
  const stmts = [];
  const taken = new Set(plan.values());
  // 다른 학생이 같은 번호를 갖고 있으면 비우기 (번호는 한 학생에게만)
  for (const s of studs) if (s.card_no && taken.has(s.card_no) && plan.get(s.id) !== s.card_no) stmts.push(env.DB.prepare("UPDATE students SET card_no = '' WHERE id = ?").bind(s.id));
  for (const [id, no] of plan) {
    const s = studs.find((x) => x.id === id);
    if (s.card_no === no) { same++; continue; }
    changed++;
    stmts.push(env.DB.prepare('UPDATE students SET card_no = ? WHERE id = ?').bind(no, id));
  }
  if (!preview && stmts.length) await env.DB.batch(stmts);
  const noCard = studs.filter((s) => !plan.has(s.id) && !(s.card_no && !taken.has(s.card_no))).map((s) => ({ name: s.name, cls: s.cls || '' }));
  return { ok: true, preview, total: rows.length, matched: plan.size, changed, same, unmatched, ambiguous, noCard };
}

async function importStudents(env, body) {
  const rows = (body.rows || []).filter((r) => String(r.name || '').trim());
  const classes = await all(env, 'SELECT id, name, course_id FROM classes WHERE deleted = 0');
  const cMap = new Map(classes.map((c) => [c.name.replace(/\s+/g, ''), c]));
  const existing = await all(env, 'SELECT id, name FROM students WHERE deleted = 0');
  const sMap = new Map(existing.map((s) => [s.name.replace(/\s+/g, ''), s]));
  let added = 0, updated = 0, createdClasses = 0;
  for (const r of rows) {
    const name = String(r.name).trim();
    const cname = String(r.class || '').trim();
    let cls = cname ? cMap.get(cname.replace(/\s+/g, '')) : null;
    if (cname && !cls) {
      const id = (await run(env, "INSERT INTO classes (name, type, days) VALUES (?, 'group', '1,2,3,4,5')", cname)).meta.last_row_id;
      cls = { id, name: cname, course_id: null }; cMap.set(cname.replace(/\s+/g, ''), cls); createdClasses++;
    }
    const phone = normPhone(r.phone);
    const ex = sMap.get(name.replace(/\s+/g, ''));
    if (ex) {
      // 같은 이름이 이미 있으면 번호와 반만 바꾸기
      await run(env, 'UPDATE students SET phone = COALESCE(NULLIF(?, \'\'), phone), class_id = COALESCE(?, class_id) WHERE id = ?', phone, cls ? cls.id : null, ex.id);
      updated++;
    } else {
      const code = await uniqueCode(env);
      const id = (await run(env, 'INSERT INTO students (name, class_id, phone, course_id, code, created_at) VALUES (?, ?, ?, ?, ?, ?)', name, cls ? cls.id : null, phone, cls ? cls.course_id : null, code, kstNow().stamp)).meta.last_row_id;
      sMap.set(name.replace(/\s+/g, ''), { id, name }); added++;
    }
  }
  return { ok: true, added, updated, createdClasses };
}

async function saveCurriculum(env, body) {
  if (body.delete) { await run(env, 'UPDATE curricula SET deleted = 1 WHERE id = ?', Number(body.id)); return { ok: true }; }
  const name = String(body.name || '').trim();
  if (!name) throw bad('진도표 이름을 적어 주세요');
  const vals = [name, body.course_id ? Number(body.course_id) : null, body.cycle === false || body.cycle === 0 ? 0 : 1, kstNow().stamp];
  if (body.id) {
    await run(env, 'UPDATE curricula SET name=?, course_id=?, cycle=?, updated_at=? WHERE id=?', ...vals, Number(body.id));
    if (body.cc4 != null) await run(env, 'UPDATE curricula SET cc4 = ? WHERE id = ?', String(body.cc4).slice(0, 1000), Number(body.id));
    return { ok: true, id: Number(body.id) };
  }
  return { ok: true, id: (await run(env, 'INSERT INTO curricula (name, course_id, cycle, updated_at) VALUES (?,?,?,?)', ...vals)).meta.last_row_id };
}

async function importCurriculum(env, body) {
  let id = Number(body.curriculum_id) || 0;
  if (!id) id = (await saveCurriculum(env, { name: body.name, course_id: body.course_id, cycle: body.cycle !== false })).id;
  const lessons = (body.lessons || []).filter((l) => String(l.title || l.content || '').trim());
  if (!lessons.length) throw bad('읽은 차시가 없어요');
  const stmts = [];
  if (body.mode !== 'append') stmts.push(env.DB.prepare('DELETE FROM lessons WHERE curriculum_id = ?').bind(id));
  let base = 0;
  if (body.mode === 'append') base = (await first(env, 'SELECT COALESCE(MAX(seq), 0) AS m FROM lessons WHERE curriculum_id = ?', id)).m;
  lessons.forEach((l, i) => {
    const seq = l.seq != null && l.seq !== '' && !isNaN(Number(l.seq)) ? Number(l.seq) + (body.mode === 'append' && Number(l.seq) <= base ? base : 0) : base + i + 1;
    stmts.push(env.DB.prepare('INSERT INTO lessons (curriculum_id, seq, title, content, homework, theme, story, grammar, cc4) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, seq, String(l.title || '').trim() || `${seq}차시`, String(l.content || '').trim(), String(l.homework || '').trim(),
        String(l.theme || '').trim(), String(l.story || '').trim(), String(l.grammar || '').trim(), String(l.cc4 || '').trim()));
  });
  for (let i = 0; i < stmts.length; i += 80) await env.DB.batch(stmts.slice(i, i + 80));
  await run(env, 'UPDATE curricula SET updated_at = ? WHERE id = ?', kstNow().stamp, id);
  return { ok: true, id, count: lessons.length };
}

async function saveLesson(env, body) {
  if (body.delete) { await run(env, 'DELETE FROM lessons WHERE id = ?', Number(body.id)); return { ok: true }; }
  const seq = Number(body.seq);
  if (isNaN(seq)) throw bad('차시 번호는 숫자로 적어 주세요');
  const vals = [seq, String(body.title || '').trim(), String(body.content || ''), String(body.homework || ''),
    String(body.theme || ''), String(body.story || ''), String(body.grammar || ''), String(body.cc4 || '')];
  if (body.id) { await run(env, 'UPDATE lessons SET seq=?, title=?, content=?, homework=?, theme=?, story=?, grammar=?, cc4=? WHERE id=?', ...vals, Number(body.id)); return { ok: true, id: Number(body.id) }; }
  return { ok: true, id: (await run(env, 'INSERT INTO lessons (seq, title, content, homework, theme, story, grammar, cc4, curriculum_id) VALUES (?,?,?,?,?,?,?,?,?)', ...vals, Number(body.curriculum_id))).meta.last_row_id };
}

async function lessonsOf(env, url) {
  const id = Number(url.searchParams.get('curriculum_id'));
  const cur = await first(env, 'SELECT * FROM curricula WHERE id = ?', id);
  if (!cur) throw bad('진도표를 찾을 수 없어요');
  const lessons = await all(env, 'SELECT * FROM lessons WHERE curriculum_id = ? ORDER BY seq, id', id);
  const used = await all(env, `SELECT 'class' AS t, name FROM classes WHERE curriculum_id = ? AND deleted = 0
    UNION ALL SELECT 'student' AS t, name FROM students WHERE curriculum_id = ? AND deleted = 0`, id, id);
  return { curriculum: cur, lessons, used };
}

async function testSms(env, body) {
  const settings = await getSettings(env);
  const to = normPhone(body.phone || settings.director_phone || env.SOLAPI_SENDER);
  const text = `[${settings.academy || '수업 관리'}] 테스트 문자예요. 이 문자가 보이면 솔라피 연결이 잘 된 거예요.`;
  const r = (await sendBatch(env, [{ key: 't', to, text, kakao: null }])).get('t');
  return { ok: r.ok, error: r.error, to };
}

async function kakaoTest(env, body) {
  const settings = await getSettings(env);
  const t = (settings.kakao.templates || []).find((x) => x.uid === body.uid);
  if (!t) throw bad('먼저 저장해 주세요');
  if (!settings.kakao.pfId) throw bad('카카오 채널 ID(KA01PF…)를 먼저 넣어 주세요');
  const to = normPhone(body.phone || settings.director_phone || env.SOLAPI_SENDER);
  const sample = { 학원: settings.academy || '학원', 학원연락처: settings.academy_phone || '', 학생명: '홍길동', 반: '테스트반', 날짜: '11월 13일 (금)', 출석: '출석', 오늘할일: 'Unit 3 · 본문 읽기', 학습내용: '본문 읽기', 숙제: '워크북 12~13쪽', 다음수업: 'Unit 4', 지난숙제내용: '단어 암기', 지난숙제결과: '완료', 선생님한마디: '발표를 아주 잘했어요.', 학습성취: '발표를 아주 잘했어요.', 사진코드: 'test', 인사: '안녕하세요, 어머님!', 마무리: '감사합니다.', 출석멘트: '', 숙제멘트: '숙제를 꼼꼼하게 해 왔어요.', 주간멘트: '꾸준히 잘하고 있어요.', 기간: '11/10(월) ~ 11/13(목)', 대상월: '11월', 출석요약: '출석 4 · 지각 0 · 결석 0', 숙제완료율: '100% (미제출 0회)', 숙제현황: '100% (미제출 0회)', 진도: 'Unit 1 → Unit 4', 코멘트: '잘하고 있어요.', 보완사항: '특별히 보완할 점 없이 잘 해내고 있어요.', 다음학습계획: 'Unit 5', 시험: 'Voca 18/20 (좋음)', 시험멘트: '시험도 좋은 점수로 잘 통과했어요.', 시험요약: 'Voca 평균 92% (4회)', 수업시작시각: '16:00', 등원시각: '16:12', 지각분: '12', 집계기간: '11/3(월) ~ 11/13(목)', 숙제내역: '- 11/3(월) 워크북 12~13쪽: 미제출\n- 11/5(수) 단어 암기: 미흡\n- 11/7(금) 워크북 14쪽: 미제출\n- 11/11(화) 리딩 녹음: 미흡\n- 11/13(목) 워크북 15쪽: 미제출', 누적횟수: '5' };
  const item = { key: 'k', to, text: renderTemplate(t.text, sample, 'kakao'), kakao: { pfId: settings.kakao.pfId, templateId: t.templateId, variables: kakaoVariables(kakaoFieldText(t), sample) } };
  const r = (await sendBatch(env, [item])).get('k');
  return { ok: r.ok, channel: r.channel, error: r.error, to };
}

// ───────── 솔라피 OAuth2: 먼저 테스트, 통과하면 전환 ─────────
async function oauthTest(env) {
  const settings = await getSettings(env);
  const steps = [];
  const add = (name, ok, detail) => steps.push({ name, ok, detail });
  // 1. 토큰 발급
  try { await getAccessToken(env); add('토큰 발급', true, 'Refresh Token으로 Access Token을 받았어요'); }
  catch (e) { add('토큰 발급', false, e.message); return { steps, passed: false }; }
  // 2. 잔액 조회 (권한이 없으면 건너뜀)
  try {
    const b = await solapiBalance(env, { mode: 'oauth2' });
    add('잔액 조회', true, `잔액 ${Number(b.balance ?? b.cash ?? 0).toLocaleString()}원`);
  } catch (e) { add('잔액 조회', true, `건너뜀 (${e.message}) — 발송에는 영향 없어요`); }
  const to = normPhone(settings.director_phone || env.SOLAPI_SENDER);
  const only = settings.kakao.only !== false;
  // 3. 테스트 문자 (알림톡 전용이면 건너뜀)
  if (only) add('테스트 문자', true, '건너뜀 (알림톡 전용으로 쓰고 있어요)');
  else {
    const sms = (await sendBatch(env, [{ key: 't', to, text: `[${settings.academy || '수업 관리'}] OAuth2 연결 테스트 문자예요.`, kakao: null }], { mode: 'oauth2' })).get('t');
    add('테스트 문자', !!sms.ok, sms.ok ? `${to.slice(0, 3)}-****-${to.slice(-4)}으로 보냈어요` : sms.error);
  }
  // 4. 알림톡 테스트 (알림톡 전용이면 꼭 필요)
  const k = settings.kakao || {};
  const tpl = (k.templates || []).find((t) => t.templateId && t.text && t.kind === 'daily') || (k.templates || []).find((t) => t.templateId && t.text);
  if (k.pfId && tpl) {
    const sample = { 학원: settings.academy || '학원', 학원연락처: settings.academy_phone || '', 학생명: '홍길동', 반: '테스트반', 날짜: '테스트', 출석: '출석', 오늘할일: '테스트', 숙제: '테스트', 다음수업: '테스트', 지난숙제내용: '테스트', 지난숙제결과: '완료', 선생님한마디: 'OAuth2 연결 테스트예요.', 학습성취: '테스트', 사진코드: 'test', 시험: 'Voca 20/20 (좋음)' };
    const item = { key: 'k', to, text: renderTemplate(tpl.text, sample, 'kakao'), kakao: { pfId: k.pfId, templateId: tpl.templateId, variables: kakaoVariables(kakaoFieldText(tpl), sample) } };
    const r = (await sendBatch(env, [item], { mode: 'oauth2' })).get('k');
    add('알림톡 테스트', !!r.ok, r.ok ? (r.channel === 'kakao' ? '알림톡으로 보냈어요' : '알림톡이 안 돼서 문자로 보냈어요') : r.error);
  } else if (only) add('알림톡 테스트', false, k.pfId ? '알림톡 템플릿이 아직 없어요. 카카오 승인을 받은 일간 리포트 템플릿을 먼저 등록해 주세요' : '카카오 채널 ID(KA01PF…)와 승인받은 알림톡 템플릿을 먼저 등록해 주세요');
  else add('알림톡 테스트', true, '건너뜀 (등록된 알림톡 템플릿이 없어요)');
  const passed = steps.every((s) => s.ok);
  if (passed) await setSetting(env, 'solapi_auth', { ...(settings.solapi_auth || {}), test_ok_at: kstNow().stamp });
  return { steps, passed };
}

async function setAuthMode(env, body) {
  const settings = await getSettings(env);
  const cur = settings.solapi_auth || {};
  if (body.mode === 'oauth2') {
    const ok = cur.test_ok_at && Date.now() - Date.parse(cur.test_ok_at.replace(' ', 'T') + '+09:00') < 7 * 864e5;
    if (!ok) throw bad('먼저 "OAuth2 연결 테스트"를 통과해야 바꿀 수 있어요');
    await setSetting(env, 'solapi_auth', { ...cur, mode: 'oauth2', switched_at: kstNow().stamp });
  } else {
    await setSetting(env, 'solapi_auth', { ...cur, mode: 'apikey' });
  }
  return { ok: true, mode: body.mode === 'oauth2' ? 'oauth2' : 'apikey' };
}

async function exportCsv(env, me, url) {
  const from = url.searchParams.get('from') || addDays(kstNow().date, -30);
  const to = url.searchParams.get('to') || kstNow().date;
  const days = await all(env, `SELECT d.*, s.name AS student_name, c.name AS class_name, c.type AS class_type, c.teacher_id
    FROM days d LEFT JOIN students s ON s.id = d.student_id LEFT JOIN classes c ON c.id = d.class_id
    WHERE d.date >= ? AND d.date <= ? ORDER BY d.date, c.name, s.name`, from, to);
  const logs = await all(env, 'SELECT * FROM logs WHERE date >= ? AND date <= ?', from, to);
  const lMap = new Map(logs.map((l) => [`${l.date}|${l.target}`, l]));
  const tRows = await all(env, 'SELECT * FROM tests WHERE date >= ? AND date <= ? ORDER BY kind', from, to);
  const tMap = new Map();
  for (const t of tRows) { const k = `${t.date}|${t.student_id}`; if (!tMap.has(k)) tMap.set(k, []); tMap.get(k).push(t); }
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [['날짜', '반', '학생', '출결', '사유', '지난 숙제 결과', '오늘 할 일', '오늘 숙제', '다음 수업', '시험 (맞은 수/문항 수)', '선생님 한마디'].map(q).join(',')];
  for (const d of days) {
    if (me.role === 'teacher' && d.teacher_id !== me.id) continue;
    let l = lMap.get(`${d.date}|${d.class_type === 'individual' ? 's' + d.student_id : 'c' + d.class_id}`) || {};
    {
      const mine = logs.filter((x) => x.date === d.date && (x.target === `s${d.student_id}` || x.target.startsWith(`s${d.student_id}t`)));
      const all3 = mine.length ? mine : logs.filter((x) => x.date === d.date && (x.target === `c${d.class_id}` || x.target.startsWith(`c${d.class_id}t`)));
      if (all3.length > 1) l = { today: all3.map((x) => x.today).filter(Boolean).join(' / '), homework: all3.map((x) => x.homework).filter(Boolean).join(' / '), next: all3.map((x) => x.next).filter(Boolean).join(' / ') };
      else if (all3.length) l = all3[0];
    }
    lines.push([d.date, d.class_name, d.student_name, ATT_LABEL[d.att] || '', d.reason, HW_LABEL[d.hw] || '', l.today, l.homework, l.next, testText(tMap.get(`${d.date}|${d.student_id}`)), d.comment].map(q).join(','));
  }
  return new Response('﻿' + lines.join('\r\n'), {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(`수업기록_${from}_${to}.csv`)}` },
  });
}

// ───────── 주소 연결 ─────────
export async function handleApi(request, env, ctx, url, version) {
  const path = url.pathname;
  const method = request.method;
  const body = method === 'POST' && (request.headers.get('content-type') || '').includes('json') ? await request.json().catch(() => ({})) : {};

  if (path === '/api/version') return json({ version });
  if (path === '/api/boot') return json(await boot(env, request, await getMe(env, request), version));
  if (path === '/api/setup' && method === 'POST') { const c = await setup(env, request, body); return json({ ok: true }, 200, { 'Set-Cookie': c }); }
  if (path === '/api/login' && method === 'POST') { const c = await login(env, request, body); return json({ ok: true }, 200, { 'Set-Cookie': c }); }
  if (path === '/api/logout') {
    const t = cookieOf(request, 'sid'); if (t) await run(env, 'DELETE FROM sessions WHERE token = ?', t);
    return json({ ok: true }, 200, { 'Set-Cookie': 'sid=; Path=/; Max-Age=0' });
  }

  const me = await getMe(env, request);
  if (!me) throw new HttpError(401, '다시 로그인해 주세요');

  // 앱 주소 기억 (예약 발송 메시지 속 사진 링크용)
  if (!/localhost|127\.0\.0\.1/.test(url.host)) {
    const s = await first(env, "SELECT v FROM settings WHERE k = 'base_url'");
    const origin = url.origin;
    if (!s || JSON.parse(s.v) !== origin) await setSetting(env, 'base_url', origin);
  }

  const R = {
    'GET /api/meta': () => meta(env, me),
    'GET /api/evals': () => evalsGet(env, me, url),
    'POST /api/evals': async () => {
      await assertStudent(env, me, body.student_id);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(body.date))) throw bad('날짜가 올바르지 않아요');
      const stamp = await saveEvalMarks(env, me, body.date, Number(body.student_id), body.marks);
      return { ok: true, saved_at: stamp };
    },
    'POST /api/evals/items': async () => {
      if (!(await teacherOwnsClass(env, me, body.class_id))) throw new HttpError(403, '내 반이 아니에요');
      await saveEvalDayItems(env, me, String(body.date), body.class_id, body.items);
      return { ok: true, saved_at: kstNow().stamp };
    },
    'POST /api/daynotes': async () => {
      await assertStudent(env, me, body.student_id);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(body.date))) throw bad('날짜가 올바르지 않아요');
      return { ok: true, saved_at: await saveDayNote(env, me, body.date, Number(body.student_id), body.fields) };
    },
    'POST /api/pamus': async () => {
      await assertStudent(env, me, body.student_id);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(body.date))) throw bad('날짜가 올바르지 않아요');
      return { ok: true, saved_at: await savePamusGrades(env, me, body.date, Number(body.student_id), body.grades, body.book) };
    },
    'POST /api/pamus/areas': async () => {
      if (!(await teacherOwnsClass(env, me, body.class_id))) throw new HttpError(403, '내 반이 아니에요');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(body.date))) throw bad('날짜가 올바르지 않아요');
      await savePamusAreas(env, String(body.date), body.class_id, body.areas);
      return { ok: true, saved_at: kstNow().stamp };
    },
    'POST /api/pamus/track': async () => {
      if (!(await teacherOwnsClass(env, me, body.class_id))) throw new HttpError(403, '내 반이 아니에요');
      try { await savePamusTrack(env, body.class_id, body.track != null ? String(body.track) : null, body.age != null ? String(body.age) : null); } catch (e) { throw bad(e.message); }
      return { ok: true };
    },
    'POST /api/pamus/style': async () => {
      await assertStudent(env, me, body.student_id);
      if (!/^\d{4}-\d{2}$/.test(String(body.month))) throw bad('달이 올바르지 않아요');
      return { ok: true, fields: await savePamusStyle(env, me, String(body.month), Number(body.student_id), body.fields), saved_at: kstNow().stamp };
    },
    'GET /api/admin/pamus-chips': async () => { directorOnly(me); return { chips: await loadChips(env, { activeOnly: false }), tracks: TRACKS }; },
    'POST /api/admin/pamus-chip': async () => { directorOnly(me); try { return await saveChip(env, body); } catch (e) { throw bad(e.message); } },
    'POST /api/ext-test': async () => {
      await assertStudent(env, me, body.student_id);
      if (body.delete) { await run(env, 'DELETE FROM ext_tests WHERE id = ? AND student_id = ?', Number(body.id), Number(body.student_id)); return { ok: true }; }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(body.date || ''))) throw bad('날짜를 넣어 주세요');
      const areas = (Array.isArray(body.areas) ? body.areas : []).slice(0, 8).map((a) => ({ name: String(a.name || '').trim().slice(0, 20), score: a.score === '' || a.score == null ? '' : Number(a.score), max: Number(a.max) || 100, nat: a.nat === '' || a.nat == null ? '' : Number(a.nat) }))
        .filter((a) => a.name && a.score !== '' && !isNaN(a.score));
      if (!areas.length) throw bad('영역별 점수를 하나 이상 넣어 주세요');
      if (areas.some((a) => (a.nat !== '' && isNaN(a.nat)) || a.score > a.max)) throw bad('점수를 다시 확인해 주세요 (만점보다 클 수 없어요)');
      const name = String(body.name || '').trim().slice(0, 40) || '시험';
      const now = kstNow().stamp;
      if (body.id) await run(env, 'UPDATE ext_tests SET date = ?, name = ?, areas = ?, teacher_id = ?, updated_at = ? WHERE id = ? AND student_id = ?', body.date, name, JSON.stringify(areas), me.id || null, now, Number(body.id), Number(body.student_id));
      else await run(env, 'INSERT INTO ext_tests (student_id, date, name, areas, teacher_id, updated_at) VALUES (?, ?, ?, ?, ?, ?)', Number(body.student_id), body.date, name, JSON.stringify(areas), me.id || null, now);
      return { ok: true };
    },
    'GET /api/reading/books': () => readingBooks(),
    'GET /api/reading': async () => { await assertStudent(env, me, url.searchParams.get('student_id')); return { list: await readingList(env, url.searchParams.get('student_id')) }; },
    'POST /api/reading': async () => { await assertStudent(env, me, body.student_id); return readingSave(env, me, body); },
    'POST /api/reading/comment': async () => { await assertStudent(env, me, body.student_id); const s = await first(env, 'SELECT name FROM students WHERE id = ?', Number(body.student_id)); return readingComment(env, (s && s.name) || '', body); },
    'GET /api/report': () => reportGet(env, me, url),
    'POST /api/report/edit': () => reportEdit(env, me, body),
    'POST /api/report/regenerate': () => reportRegenerate(env, me, body),
    'POST /api/report/process': () => reportProcess(env, body),
    'POST /api/report/polish': async () => {
      const r = await reportRow(env, me, body.id);
      const text = String(body.text || '').trim();
      if (!text) throw bad('먼저 짧게라도 적어 주세요');
      const field = String(body.field || 'teacher_comment');
      const out = await polishField(env, await getSettings(env), JSON.parse(r.facts || '{}'), field, text);
      return Array.isArray(out) ? { list: out, text: out.join('\n') } : { text: out };
    },
    // 반별 다음 기간 계획 (Weekly Plan) — 성장 리포트 "다음 학습 예정"에 들어가요
    'GET /api/plans': async () => {
      const kind = String(url.searchParams.get('kind') || 'growth');
      if (!REPORT_KIND[kind] || kind === 'consult') throw bad('리포트 종류가 올바르지 않아요');
      const ref = periodOfKind(await getSettings(env), REPORT_KIND[kind], String(url.searchParams.get('ref') || kstNow().date)).ref;
      const ctx = await buildDay(env, kstNow().date, { allDays: true, teacherId: me.role === 'teacher' ? me.id : null });
      const rows = await all(env, 'SELECT class_id, fields FROM class_plans WHERE kind = ? AND ref = ?', kind, ref);
      const saved = new Map(rows.map((r) => { let f = {}; try { f = JSON.parse(r.fields || '{}'); } catch { /* */ } return [r.class_id, f]; }));
      const period = periodOfKind(await getSettings(env), REPORT_KIND[kind], ref);
      const out = [];
      for (const c of ctx.classes.filter((x) => x.type !== 'individual')) {
        const auto = await autoPlan(env, c.id, period).catch(() => null) || { class: c.name };
        out.push({ id: c.id, name: c.name, saved: saved.has(c.id), fields: saved.get(c.id) || auto, auto });
      }
      return { kind, ref, fields: PLAN_FIELDS, classes: out };
    },
    'POST /api/plans': async () => {
      if (!(await teacherOwnsClass(env, me, body.class_id))) throw new HttpError(403, '내 반이 아니에요');
      const kind = String(body.kind || 'growth');
      if (!REPORT_KIND[kind] || kind === 'consult') throw bad('리포트 종류가 올바르지 않아요');
      const ref = periodOfKind(await getSettings(env), REPORT_KIND[kind], String(body.ref || kstNow().date)).ref;
      const f = {};
      for (const [k] of PLAN_FIELDS) f[k] = String((body.fields || {})[k] || '').slice(0, 500);
      await run(env, `INSERT INTO class_plans (class_id, kind, ref, fields, updated_at) VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(class_id, kind, ref) DO UPDATE SET fields = excluded.fields, updated_at = excluded.updated_at`, Number(body.class_id), kind, ref, JSON.stringify(f), kstNow().stamp);
      return { ok: true, saved_at: kstNow().stamp };
    },
    // 상담용 리포트: 학생 한 명, 최근 3개월
    'POST /api/report/consult': async () => {
      const s = await assertStudent(env, me, body.student_id);
      const date = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date)) ? body.date : kstNow().date;
      const settings = await getSettings(env);
      const w = await ensureReports(env, settings, date, 'consult', { studentId: s.id });
      const r = await first(env, "SELECT id, status FROM reports WHERE kind = 'consult' AND ref = ? AND student_id = ?", w.ref, s.id);
      if (!r) throw bad('최근 3개월 동안 이 학생의 수업 기록이 없어서 만들 수 없어요');
      if (r.status !== 'ready' || body.rewrite) {
        await run(env, "UPDATE reports SET edited = NULL, status = 'queued', tries = 0 WHERE id = ?", r.id);
        await processQueue(env, { id: r.id, settings });
      }
      return { id: r.id };
    },
    'GET /api/report/consults': async () => {
      const vis = await visibleStudentIds(env, me);
      const rows = await all(env, `SELECT r.id, r.ref, r.status, r.student_id, s.name AS student, c.name AS class_name FROM reports r
        JOIN students s ON s.id = r.student_id LEFT JOIN classes c ON c.id = s.class_id WHERE r.kind = 'consult' ORDER BY r.ref DESC, s.name LIMIT 300`);
      return { list: rows.filter((r) => !vis || vis.has(r.student_id)) };
    },
    'POST /api/report/polish-all': async () => {
      const r = await reportRow(env, me, body.id);
      return polishAll(env, await getSettings(env), JSON.parse(r.facts || '{}'), body.content || {}, body.base || null);
    },
    'GET /api/works': async () => {
      const s = await assertStudent(env, me, url.searchParams.get('student_id'));
      const settings = await getSettings(env);
      const date = /^\d{4}-\d{2}-\d{2}$/.test(String(url.searchParams.get('date'))) ? url.searchParams.get('date') : kstNow().date;
      const p = periodFor(settings, date);
      return { list: await worksList(env, s.id, p.from, p.to), period: p, types: WORK_TYPES };
    },
    'POST /api/works/update': async () => { const w = await workRow(env, body.id); await assertStudent(env, me, w.student_id); return { work: await workUpdate(env, w, body) }; },
    'POST /api/works/analyze': async () => {
      const w = await workRow(env, body.id); const s = await assertStudent(env, me, w.student_id);
      const info = await first(env, 'SELECT s.name AS student, c.name AS class_name FROM students s LEFT JOIN classes c ON c.id = s.class_id WHERE s.id = ?', s.id);
      return { work: await workAnalyze(env, w, info || {}) };
    },
    'POST /api/works/delete': async () => { const w = await workRow(env, body.id); await assertStudent(env, me, w.student_id); return workDelete(env, w); },
    'GET /api/today': () => today(env, me, url),
    'POST /api/attendance': () => saveAttendance(env, me, body, ctx),
    'GET /api/scan/students': () => scanStudents(env),
    'GET /api/scan/log': () => scanLog(env, url),
    'POST /api/scan': () => scanSave(env, me, body, ctx),
    'POST /api/scan/undo': () => scanUndo(env, body, ctx),
    'POST /api/attendance/all': () => attendanceAll(env, me, body, ctx),
    'POST /api/record': () => saveRecord(env, me, body, ctx),
    'POST /api/student-curriculum': () => setStudentCurriculum(env, me, body),
    'GET /api/homework': () => homework(env, me, url),
    'GET /api/messages': () => listMessages(env, me, url),
    'POST /api/messages/generate': async () => {
      // 성장 리포트는 20명씩 나눠서 (part 0, 1, 2 …) → 마지막에 미리보기
      if (REPORT_KIND[body.kind] && body.part != null) {
        const settings = await getSettings(env);
        const gs = body.kind === 'growth1' ? oneWeek(settings) : settings;
        const ref = periodOfKind(settings, REPORT_KIND[body.kind], String(body.ref || kstNow().date)).ref;
        const w = await ensureReports(env, gs, ref, REPORT_KIND[body.kind], { part: Number(body.part) });
        const next = Number(body.part) + 1 < w.parts ? Number(body.part) + 1 : null;
        if (next == null) await generate(env, body.kind, ref, { settings, noEnsure: true });
        return { ok: true, next, parts: w.parts };
      }
      await generate(env, body.kind, body.ref); return { ok: true };
    },
    'POST /api/messages/check': () => checkMessages(env, me, body),
    'POST /api/messages/edit': () => editMessage(env, me, body),
    'POST /api/messages/restore': () => restoreMessage(env, me, body),
    'POST /api/messages/override': () => overrideMessage(env, me, body),
    'POST /api/messages/send': () => sendNow(env, me, body),
    'GET /api/messages/sent': () => sentHistory(env, me, url),
    'POST /api/messages/photo': async () => {
      const m = await first(env, 'SELECT id, student_id FROM messages WHERE id = ?', Number(body.id));
      if (!m) throw bad('메시지를 찾을 수 없어요');
      await assertStudent(env, me, m.student_id);
      await run(env, 'UPDATE messages SET photo_off = ? WHERE id = ?', body.off ? 1 : 0, m.id);
      return { ok: true };
    },
    'GET /api/lessons': () => lessonsOf(env, url),
    'GET /api/media': async () => { await assertStudent(env, me, url.searchParams.get('student_id')); return { list: await mediaList(env, Number(url.searchParams.get('student_id')), url.searchParams.get('date')) }; },
    'POST /api/media/start': async () => { await assertStudent(env, me, body.student_id); return mediaStart(env, body); },
    'GET /api/admin': () => { directorOnly(me); return adminData(env); },
    'POST /api/admin/settings': () => { directorOnly(me); return saveSetting(env, body); },
    'POST /api/admin/director-password': () => { directorOnly(me); return saveDirectorPw(env, body); },
    'POST /api/admin/teacher': () => { directorOnly(me); return saveTeacher(env, body); },
    'POST /api/admin/course': () => { directorOnly(me); return saveCourse(env, body); },
    'POST /api/admin/class': () => { directorOnly(me); return saveClass(env, body); },
    'POST /api/admin/student': () => { directorOnly(me); return saveStudent(env, body); },
    'POST /api/admin/students/import': () => { directorOnly(me); return importStudents(env, body); },
    'POST /api/admin/students/cardnos': () => { directorOnly(me); return matchCardNos(env, body); },
    'POST /api/admin/curriculum': () => { directorOnly(me); return saveCurriculum(env, body); },
    'POST /api/admin/curriculum/import': () => { directorOnly(me); return importCurriculum(env, body); },
    'POST /api/admin/lesson': () => { directorOnly(me); return saveLesson(env, body); },
    'POST /api/admin/test-sms': () => { directorOnly(me); return testSms(env, body); },
    'POST /api/admin/kakao-test': () => { directorOnly(me); return kakaoTest(env, body); },
    'POST /api/admin/kakao-check': () => ({ fields: checkKakaoFields([body.text, body.buttonUrl].filter(Boolean).join('\n')) }),
    'GET /api/admin/solapi': async () => {
      directorOnly(me);
      const st = solapiStatus(env);
      st.mode = await authMode(env);
      st.oauth = await oauthStatus(env);
      if (st.mode === 'oauth2') st.ready = !!(st.oauth.hasSender && st.oauth.hasEncKey && st.oauth.stored && st.oauth.status !== 'reissue');
      if (st.ready) { try { const b = await solapiBalance(env); st.balance = b.balance ?? b.cash ?? null; st.point = b.point ?? null; } catch (e) { st.error = e.message; } }
      return st;
    },
    'POST /api/admin/oauth-test': () => { directorOnly(me); return oauthTest(env); },
    'POST /api/admin/auth-mode': () => { directorOnly(me); return setAuthMode(env, body); },
  };
  const key = `${method} ${path}`;
  if (R[key]) return json(await R[key]());

  if (path === '/api/export.csv') return exportCsv(env, me, url);

  let m;
  if (path === '/api/works/upload' && method === 'POST') {
    await assertStudent(env, me, url.searchParams.get('student_id'));
    return json({ work: await workUpload(env, me, url, request) });
  }
  if ((m = path.match(/^\/api\/works\/(\d+)\/img$/)) && method === 'GET') {
    const w = await workRow(env, m[1]); await assertStudent(env, me, w.student_id);
    return workImage(env, w);
  }
  if ((m = path.match(/^\/api\/media\/(\d+)\/part$/)) && method === 'PUT') {
    const row = await first(env, 'SELECT student_id FROM media WHERE id = ?', Number(m[1]));
    if (!row) throw bad('업로드 정보를 찾을 수 없어요');
    await assertStudent(env, me, row.student_id);
    return json(await mediaPart(env, Number(m[1]), Number(url.searchParams.get('n') || 1), request));
  }
  if ((m = path.match(/^\/api\/media\/(\d+)\/complete$/)) && method === 'POST') {
    const row = await first(env, 'SELECT student_id FROM media WHERE id = ?', Number(m[1]));
    if (!row) throw bad('업로드 정보를 찾을 수 없어요');
    await assertStudent(env, me, row.student_id);
    const r = await mediaComplete(env, Number(m[1]), body);
    ctx.waitUntil(refreshIfExists(env, r.date).catch(() => {})); // 사진을 올리면 그 학생 미리보기도 바로 다시 만들기
    return json(r);
  }
  if ((m = path.match(/^\/api\/media\/(\d+)$/)) && method === 'DELETE') {
    const row = await first(env, 'SELECT student_id FROM media WHERE id = ?', Number(m[1]));
    if (row) await assertStudent(env, me, row.student_id);
    const r = await mediaDelete(env, Number(m[1]));
    if (r.date) ctx.waitUntil(refreshIfExists(env, r.date).catch(() => {}));
    return json(r);
  }
  throw new HttpError(404, '없는 주소예요');
}
