// 수업 관리 앱 — 시작점
// Cloudflare Workers + D1(데이터) + R2(사진·영상) + 10분마다 예약 실행

import { ensureSchema, getSettings, all, run } from './db.js';
import { json, HttpError, kstNow, hmToMin, isLastDayOfMonth, addDays, dowOf } from './util.js';
import { handleApi, getMe } from './api.js';
import { readingPage, readingBlank } from './reading.js';
import { serveMedia, galleryPage, cleanupMedia } from './media.js';
import { generate, sendMessages } from './messages.js';
import { buildDay } from './context.js';
import { reportPage, reportWorkImage, processQueue, growthSettings, periodFor, ensureReports, removeSkipped } from './growth.js';
import { processWorks, cleanupWorks } from './works.js';

function versionOf(env) {
  const id = env.CF_VERSION_METADATA && env.CF_VERSION_METADATA.id;
  return id ? String(id).slice(0, 8) : 'dev';
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const version = versionOf(env);
    try {
      await ensureSchema(env);
      // 성장 리포트 진행 상황 (이름 없이 숫자만) — 원장님 대신 진행 상황을 확인하려고
      if (url.pathname === '/status/growth') {
        const rows = await all(env, "SELECT ref, status, source, COUNT(*) AS n, MAX(updated_at) AS last, SUM(CASE WHEN error != '' THEN 1 ELSE 0 END) AS err FROM reports WHERE kind = 'weekly' AND ref >= date('now', '-20 day') GROUP BY ref, status, source ORDER BY ref DESC");
        const jobs = await all(env, "SELECT job, date FROM jobs WHERE job LIKE 'growth-gen-%' AND date >= date('now', '-20 day') ORDER BY date DESC, job");
        const errs = await all(env, "SELECT substr(error, 1, 120) AS e, COUNT(*) AS n FROM reports WHERE kind = 'weekly' AND ref >= date('now', '-20 day') AND error != '' GROUP BY e ORDER BY n DESC LIMIT 5");
        return json({ version, now: kstNow().stamp, rows, jobs, errs });
      }
      if (url.pathname.startsWith('/api/')) return await handleApi(request, env, ctx, url, version);
      let m;
      if ((m = url.pathname.match(/^\/m\/([A-Za-z0-9]+)$/))) return await serveMedia(env, ctx, m[1], request);
      if ((m = url.pathname.match(/^\/g\/([A-Za-z0-9]+)$/))) return await galleryPage(env, m[1]);
      if ((m = url.pathname.match(/^\/r\/([A-Za-z0-9]+)$/))) return await reportPage(env, request, m[1]);
      if ((m = url.pathname.match(/^\/r\/([A-Za-z0-9]+)\/w\/([A-Za-z0-9]+)$/))) return await reportWorkImage(env, request, m[1], m[2]);
      if ((m = url.pathname.match(/^\/rr\/([A-Za-z0-9]+)$/))) return await readingPage(env, request, m[1], await getMe(env, request));
      if (url.pathname === '/reading-form') return await readingBlank(env, await getMe(env, request));
      if (url.pathname === '/' || url.pathname === '/index.html') {
        // 화면 파일에 버전 번호를 넣어서, 새로 배포하면 휴대폰에 옛날 화면이 남지 않게
              const res = await env.ASSETS.fetch(new URL('/', url));
        const html = (await res.text()).replaceAll('__APP_VERSION__', version);
        return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
      }
      return env.ASSETS.fetch(request);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: '서버에서 문제가 생겼어요: ' + (e && e.message) }, 500);
    }
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil((async () => {
      await ensureSchema(env);
      await runSchedule(env);
    })().catch((e) => console.error('schedule', e)));
  },
};

async function claimJob(env, job, date) {
  const r = await run(env, 'INSERT INTO jobs (job, date, done_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING', job, date, kstNow().stamp);
  return !!(r.meta && r.meta.changes);
}

/** 선생님이 저장을 안 눌렀어도, 출석한 반은 미리 채워진 진도를 오늘 기록으로 남겨서 다음 수업이 다음 차시로 넘어가게 */
async function materializeLogs(env, date) {
  const ctx = await buildDay(env, date, {});
  const stmts = [];
  const stamp = kstNow().stamp;
  const add = (target, classId, p) => {
    if (!p || p.saved || !p.lesson_id) return;
    stmts.push(env.DB.prepare(`INSERT INTO logs (date, target, class_id, curriculum_id, lesson_id, seq, today, next, homework, repeat, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?) ON CONFLICT(date, target) DO NOTHING`)
      .bind(date, target, classId, p.curriculum_id, p.lesson_id, p.seq, p.today, p.next, p.homework, stamp));
  };
  const came = (s) => s.day.att === 'present' || s.day.att === 'late';
  for (const c of ctx.classes) {
    for (const s of c.students) if (s.solo && came(s)) for (const t of s.tracks || []) if (t.on && !t.free) add(t.target, c.id, t.progress);
    if (c.type !== 'individual' && c.students.some((s) => !s.solo && came(s))) for (const t of c.tracks || []) if (t.on && !t.free) add(t.target, c.id, t.progress);
  }
  for (let i = 0; i < stmts.length; i += 50) await env.DB.batch(stmts.slice(i, i + 50));
}

async function makePreviews(env, settings, now) {
  const sch = settings.schedule;
  await materializeLogs(env, now.date);
  await generate(env, 'daily', now.date, { settings });
  if (sch.missing_on) await generate(env, 'missing', now.date, { settings });
  if (sch.hw5_on) await generate(env, 'hw5', now.date, { settings });
  if (sch.weekly_on && now.dow === Number(sch.weekly_day)) await generate(env, 'weekly', now.date, { settings });
  if (sch.monthly_on && isLastDayOfMonth(now.date)) await generate(env, 'monthly', now.date.slice(0, 7), { settings });
}

async function idsToSend(env, kind, ref) {
  const rows = await all(env, "SELECT id FROM messages WHERE kind = ? AND ref = ? AND checked = 1 AND status IN ('pending','failed')", kind, ref);
  return rows.map((r) => r.id);
}

export async function runSchedule(env, nowMs = Date.now()) {
  const settings = await getSettings(env);
  if (!settings.director_pw) return;
  const now = kstNow(nowMs);
  const sch = settings.schedule;
  // 원장님 승인 후에만 보내는 방식이면 자동 발송은 하지 않아요 (이 값이 빠져 있어서 그동안 10분 작업이 중간에 멈췄어요)
  const manual = !settings.send_policy || settings.send_policy.director_only !== false;

  // 보내는 중에 멈춘 메시지 풀어 주기
  await run(env, "UPDATE messages SET status = 'failed', error = '보내는 중 멈췄어요. 다시 보내 주세요', lock_at = NULL WHERE status = 'sending' AND lock_at < ?", nowMs - 10 * 60 * 1000);

  const mins = hmToMin(now.hm);
  // 일간 알림톡: 반 시간대별로 정한 시간마다 그때까지의 기록으로 미리 만들어 두기 (안 보낸 메시지는 최신 기록으로 다시 채워져요)
  const slots = String(sch.daily_slots || '').split(/[,\s]+/).filter((t) => /^\d{1,2}:\d{2}$/.test(t));
  for (const t of slots) {
    if (mins >= hmToMin(t) && mins < hmToMin(t) + 60 && await claimJob(env, `daily-${t}`, now.date)) {
      try {
        await generate(env, 'daily', now.date, { settings });
        if (sch.missing_on) await generate(env, 'missing', now.date, { settings });
      } catch (e) { console.error('daily slot', t, e); await run(env, 'DELETE FROM jobs WHERE job = ? AND date = ?', `daily-${t}`, now.date); }
      break;
    }
  }
  if (mins >= hmToMin(sch.preview) && await claimJob(env, 'preview', now.date)) {
    await makePreviews(env, settings, now);
  }

  const diff = mins - hmToMin(sch.send);
  if (!manual && sch.auto_send && diff >= 0 && diff < 120 && await claimJob(env, 'send', now.date)) {
    if (await claimJob(env, 'preview', now.date)) await makePreviews(env, settings, now);
    await generate(env, 'daily', now.date, { settings }); // 보내기 직전 최신 기록으로
    await sendMessages(env, await idsToSend(env, 'daily', now.date), { auto: true });
    if (sch.missing_on && sch.missing_auto) {
      await generate(env, 'missing', now.date, { settings });
      await sendMessages(env, await idsToSend(env, 'missing', now.date), { auto: true });
    }
    if (sch.hw5_on && sch.hw5_auto) {
      await generate(env, 'hw5', now.date, { settings });
      await sendMessages(env, await idsToSend(env, 'hw5', now.date), { auto: true });
    }
    if (sch.weekly_on && sch.weekly_auto && now.dow === Number(sch.weekly_day)) {
      await generate(env, 'weekly', now.date, { settings });
      await sendMessages(env, await idsToSend(env, 'weekly', now.date), { auto: true });
    }
    if (sch.monthly_on && sch.monthly_auto && isLastDayOfMonth(now.date)) {
      const ref = now.date.slice(0, 7);
      await generate(env, 'monthly', ref, { settings });
      await sendMessages(env, await idsToSend(env, 'monthly', ref), { auto: true });
    }
  }

  // 주간 성장 리포트: 정한 요일·시간에 만들기 시작 → 10분마다 몇 명씩 AI로 쓰기 → 발송 시간에 "승인된" 것만 보내기
  const g = growthSettings(settings);
  // 2주마다면 기준 토요일과 짝이 맞는 날에만 (periodFor가 그날을 기준일로 돌려줄 때)
  const isGrowthDay = g.on && now.dow === Number(g.day) && periodFor(settings, now.date).ref === now.date;
  // 리포트 날 전날 밤(기본 금 22:00)부터 미리 만들고 써서, 토요일 아침 7시엔 다 쓰여 있게 (원장님 요청 2026-12-12)
  const tomorrow = addDays(now.date, 1);
  const isEve = g.on && !!g.pre && dowOf(tomorrow) === Number(g.day) && periodFor(settings, tomorrow).ref === tomorrow && mins >= hmToMin(g.pre || '22:00');
  const genRef = isEve ? tomorrow : isGrowthDay ? now.date : null;
  // 20명씩 한 묶음을 10분마다 하나씩 (한 번에 다 하면 서버 한도에 걸려요). 실패하면 다음 10분에 다시
  if (genRef) {
    try { await removeSkipped(env, settings, 'weekly', genRef); } catch (e) { console.error('skip', e); }
    for (let p = 0; p < 20; p++) {
      const job = `growth-gen-${p}`;
      if (!(await claimJob(env, job, genRef))) continue;
      try {
        const w = await ensureReports(env, settings, genRef, 'weekly', { part: p });
        if (p + 1 === w.parts) await generate(env, 'growth', genRef, { settings, noEnsure: true });
      } catch (e) { console.error('growth-gen', p, e); await run(env, 'DELETE FROM jobs WHERE job = ? AND date = ?', job, genRef); }
      break;
    }
  }
  // 올린 학습 결과물 사진: AI 코멘트가 아직 없는 것 몇 장씩
  try { await processWorks(env, 3); } catch (e) { console.error('works', e); }
  // 쓸 리포트가 많으면 10분에 최대 16명(4명씩 동시에)까지 — 성장 리포트 날 오전 안에 끝나게
  const qn = await all(env, "SELECT COUNT(*) AS n FROM reports WHERE status = 'queued'");
  const many = qn[0] && qn[0].n > Number(g.per_tick || 3);
  const refs = await processQueue(env, { settings, ...(many ? { limit: 16, parallel: 4 } : {}) });
  // 밀린 게 없으면: 기록만으로 정리된 리포트(승인 전)를 AI로 다시 써 보기 (10분에 8명)
  if (qn[0] && !qn[0].n) refs.push(...await processQueue(env, { settings, upgrade: true, limit: 8, parallel: 4 }));
  for (const r of refs) await generate(env, r.kind, r.ref, { settings, noEnsure: true, onlyStudents: new Set(r.ids) });
  const gdiff = mins - hmToMin(g.send);
  if (!manual && isGrowthDay && g.auto && gdiff >= 0 && gdiff < 120 && await claimJob(env, 'growth-send', now.date)) {
    await sendMessages(env, await idsToSend(env, 'growth', now.date), { auto: true });
  }

  if (await claimJob(env, 'cleanup', now.date)) {
    await cleanupMedia(env);
    await cleanupWorks(env);
    await run(env, 'DELETE FROM sessions WHERE expires < ?', nowMs);
  }
}
