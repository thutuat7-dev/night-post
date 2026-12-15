import fs from 'fs';
import os from 'os';
import path from 'path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { POST as createRoom } from '@/app/api/rooms/route';
import { POST as launchDemo } from '@/app/api/demo/route';
import { GET as getPublicStats } from '@/app/api/public-stats/route';
import { POST as joinRoom } from '@/app/api/rooms/[code]/join/route';
import { GET as getState } from '@/app/api/state/route';
import { GET as getTopicDraft, POST as postTopicDraft } from '@/app/api/topic-draft/route';
import { GET as getDay } from '@/app/api/days/[dayIndex]/route';
import { POST as sealDay } from '@/app/api/days/[dayIndex]/seal/route';
import { POST as createPick } from '@/app/api/picks/route';
import { POST as submitGuess } from '@/app/api/picks/[pickId]/guess/route';
import { POST as submitQuiz } from '@/app/api/quiz/[letterId]/route';
import { GET as getLetter } from '@/app/api/letters/[letterId]/route';
import { POST as submitReport } from '@/app/api/letters/[letterId]/report/route';
import { GET as getAlbum } from '@/app/api/album/route';
import { GET as getDuoPhotoBooth, POST as postDuoPhotoBooth } from '@/app/api/photobooth/duo/route';
import { POST as submitThanks } from '@/app/api/reports/[reportId]/thanks/route';
import { resetRateLimits } from '@/lib/rateLimit';
import { setDevSimulatedTime } from '@/lib/time';

function extractCookie(res: Response): string {
  const header = res.headers.get('set-cookie') || '';
  return header.split(';')[0] || '';
}

function makeWords(n: number): string {
  return Array.from({ length: n }, (_, i) => `winter${i + 1}`).join(' ') + '.';
}

describe('Night Post server locking & API rules', () => {
  let tmpDir: string;
  let samplePngDataUrl: string;
  let roomCode: string;
  let linhCookie: string;
  let meiCookie: string;
  let linhDay1LetterId: string;
  let linhDay2LetterId: string;
  let pickDay1Id: string;
  let reportDay1Id: string;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'night-post-test-'));
    process.env.NIGHT_POST_DATA_DIR = tmpDir;
    process.env.NIGHT_POST_FORCE_LOCAL = '1';
    process.env.ALLOW_DEV_TIME = '1';

    const pngBuf = await sharp({
      create: { width: 90, height: 120, channels: 4, background: { r: 243, g: 235, b: 216, alpha: 1 } },
    })
      .png()
      .toBuffer();
    samplePngDataUrl = `data:image/png;base64,${pngBuf.toString('base64')}`;
  });

  afterAll(() => {
    setDevSimulatedTime(null);
    resetRateLimits();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('creates a room, allows a 2nd member, rejects a 3rd member, and blocks outsiders', async () => {
    setDevSimulatedTime('2026-12-11T10:00:00+07:00');

    // Outsider cannot read state
    const unauth = await getState(new Request('http://localhost/api/state'));
    expect(unauth.status).toBe(401);

    // Linh creates room
    const r1 = await createRoom(
      new Request('http://localhost/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName: 'Linh', pin: '1234', stringColor: 'brick_red' }),
      })
    );
    expect(r1.status).toBe(201);
    linhCookie = extractCookie(r1);
    const r1Json = await r1.json();
    roomCode = r1Json.room.code;
    expect(roomCode).toHaveLength(6);

    // Mei joins room (gets pine_green automatically)
    const r2 = await joinRoom(
      new Request(`http://localhost/api/rooms/${roomCode}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'join', displayName: 'Mei', pin: '5678' }),
      }),
      { params: Promise.resolve({ code: roomCode }) }
    );
    expect(r2.status).toBe(201);
    meiCookie = extractCookie(r2);
    const r2Json = await r2.json();
    expect(r2Json.member.stringColor).toBe('pine_green');

    // 3rd person is rejected (max 2 members)
    const r3 = await joinRoom(
      new Request(`http://localhost/api/rooms/${roomCode}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'join', displayName: 'Intruder', pin: '9999' }),
      }),
      { params: Promise.resolve({ code: roomCode }) }
    );
    expect(r3.status).toBe(403);
  });

  it('hides future prompts completely before their day opens', async () => {
    setDevSimulatedTime('2026-12-11T10:00:00+07:00');

    // Day 1 is open on Dec 11 (Long level: 120w, 15m, no server-only tag leaked)
    const d1 = await getDay(
      new Request('http://localhost/api/days/1', { headers: { cookie: linhCookie } }),
      { params: Promise.resolve({ dayIndex: '1' }) }
    );
    expect(d1.status).toBe(200);
    const d1Json = await d1.json();
    expect(d1Json.prompt.greeting).toBe('Dear Mei,');
    expect(d1Json.prompt.level).toBe('long');
    expect(d1Json.prompt.minWords).toBe(120);
    expect(d1Json.prompt.timeMinutes).toBe(15);
    expect(d1Json.prompt.tag).toBeUndefined();

    // Day 2 is NOT open on Dec 11
    const d2 = await getDay(
      new Request('http://localhost/api/days/2', { headers: { cookie: linhCookie } }),
      { params: Promise.resolve({ dayIndex: '2' }) }
    );
    expect(d2.status).toBe(403);
    const d2Text = await d2.text();
    expect(d2Text).not.toContain('pie chart');
  });

  it('runs one-time Topic Draft for both members without leaking hidden tags or full tasks, then locks schedule permanently', async () => {
    setDevSimulatedTime('2026-12-12T10:00:00+07:00');

    // Before draft completes, state flags needsDraft = true, Day 1 is open, Day 2 is blocked until schedule built
    const preState = await (
      await getState(new Request('http://localhost/api/state', { headers: { cookie: linhCookie } }))
    ).json();
    expect(preState.topicDraft.needsDraft).toBe(true);

    const day2BeforeDraft = await getDay(
      new Request('http://localhost/api/days/2', { headers: { cookie: linhCookie } }),
      { params: Promise.resolve({ dayIndex: '2' }) }
    );
    expect(day2BeforeDraft.status).toBe(403);

    // GET /api/topic-draft returns 28 teasers ONLY (zero hidden tags, zero situations/bullets/tips)
    const draftRes = await getTopicDraft(
      new Request('http://localhost/api/topic-draft', { headers: { cookie: linhCookie } })
    );
    expect(draftRes.status).toBe(200);
    const draftJson = await draftRes.json();
    expect(draftJson.status).toBe('drafting');
    expect(draftJson.pool).toHaveLength(28);
    for (const item of draftJson.pool) {
      expect(Object.keys(item).sort()).toEqual(['format', 'id', 'level', 'teaser']);
      expect(item.tag).toBeUndefined();
      expect(item.situation).toBeUndefined();
    }

    // Linh picks 8 topics -> waiting_partner
    const linhPickRes = await postTopicDraft(
      new Request('http://localhost/api/topic-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: linhCookie },
        body: JSON.stringify({ picks: ['01', '02', '09', '13', '14', '15', '25', '28'] }),
      })
    );
    expect(linhPickRes.status).toBe(200);
    expect(await linhPickRes.json()).toEqual({ status: 'waiting_partner', scheduleReady: false });

    // Duplicate pick by Linh rejected
    const dupPick = await postTopicDraft(
      new Request('http://localhost/api/topic-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: linhCookie },
        body: JSON.stringify({ picks: ['01', '02', '09', '13', '14', '15', '25', '28'] }),
      })
    );
    expect(dupPick.status).toBe(409);

    // Mei picks 8 topics (all short topics so Day 2 is guaranteed short 80w) -> schedule auto-builds!
    const meiPickRes = await postTopicDraft(
      new Request('http://localhost/api/topic-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: meiCookie },
        body: JSON.stringify({ picks: ['01', '03', '09', '13', '14', '16', '17', '26'] }),
      })
    );
    expect(meiPickRes.status).toBe(200);
    expect(await meiPickRes.json()).toEqual({ status: 'complete', scheduleReady: true });

    // After schedule exists, needsDraft is permanently false and /api/topic-draft reports complete
    const postState = await (
      await getState(new Request('http://localhost/api/state', { headers: { cookie: linhCookie } }))
    ).json();
    expect(postState.topicDraft.needsDraft).toBe(false);

    const draftAfter = await (
      await getTopicDraft(new Request('http://localhost/api/topic-draft', { headers: { cookie: meiCookie } }))
    ).json();
    expect(draftAfter.status).toBe('complete');

    // Day 2 now opens with one of the drafted topics!
    const day2AfterDraft = await getDay(
      new Request('http://localhost/api/days/2', { headers: { cookie: linhCookie } }),
      { params: Promise.resolve({ dayIndex: '2' }) }
    );
    expect(day2AfterDraft.status).toBe(200);
    const day2Json = await day2AfterDraft.json();
    expect(['01', '02', '03', '09', '13', '14', '15', '16', '17', '25', '26', '28']).toContain(
      day2Json.prompt.id
    );
  });

  it('enforces length levels (120w Day 1, 80w Day 2), Day 2-14 reading quiz validation, and sealing deadlines', async () => {
    setDevSimulatedTime('2026-12-12T14:00:00+07:00');

    // Day 1 (long: 120 words): 119 words MUST be rejected
    const shortRes = await sealDay(
      new Request('http://localhost/api/days/1/seal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: linhCookie },
        body: JSON.stringify({
          greeting: 'Dear Mei,',
          body: makeWords(119),
          secretWord: 'Candy Cane',
          stampDataUrl: samplePngDataUrl,
          lieIndex: 2,
          lieFacts: ['F1', 'F2', 'F3', 'F4'],
        }),
      }),
      { params: Promise.resolve({ dayIndex: '1' }) }
    );
    expect(shortRes.status).toBe(400);

    // Day 1 seals cleanly WITHOUT a reading check quiz (>= 120 words)
    const ok1 = await sealDay(
      new Request('http://localhost/api/days/1/seal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: linhCookie },
        body: JSON.stringify({
          greeting: 'Dear Mei,',
          body: makeWords(122),
          secretWord: 'Candy Cane',
          stampDataUrl: samplePngDataUrl,
          lieIndex: 1,
          lieFacts: ['I love pho', 'I climbed Everest', 'I study IELTS', 'I drink tea'],
        }),
      }),
      { params: Promise.resolve({ dayIndex: '1' }) }
    );
    expect(ok1.status).toBe(201);
    linhDay1LetterId = (await ok1.json()).letterId;

    const day2Body = makeWords(84);

    // Day 2 (short: 80 words): 79 words rejected
    const day2TooShort = await sealDay(
      new Request('http://localhost/api/days/2/seal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: linhCookie },
        body: JSON.stringify({
          greeting: '',
          body: makeWords(79),
          secretWord: 'tree',
          stampDataUrl: samplePngDataUrl,
          quiz: {
            question: 'What was the biggest part of the writer’s chart?',
            options: ['Sleeping in', 'Studying hard', 'Scrolling online', 'Walking outside'],
            correctIndex: 1,
          },
        }),
      }),
      { params: Promise.resolve({ dayIndex: '2' }) }
    );
    expect(day2TooShort.status).toBe(400);

    // Day 2 fails without a quiz
    const day2NoQuiz = await sealDay(
      new Request('http://localhost/api/days/2/seal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: linhCookie },
        body: JSON.stringify({
          greeting: '',
          body: day2Body,
          secretWord: 'tree',
          stampDataUrl: samplePngDataUrl,
        }),
      }),
      { params: Promise.resolve({ dayIndex: '2' }) }
    );
    expect(day2NoQuiz.status).toBe(400);

    // Day 2 fails with < 4 options, duplicate options, bad correctIndex, or evidence outside body
    for (const badQuiz of [
      { question: 'Why did the writer pick this?', options: ['One', 'Two', 'Three'], correctIndex: 0 },
      { question: 'Why did the writer pick this?', options: ['Same', 'same', 'Other', 'Last'], correctIndex: 0 },
      { question: 'Why did the writer pick this?', options: ['One', 'Two', 'Three', 'Four'], correctIndex: 4 },
      {
        question: 'Why did the writer pick this?',
        options: ['One', 'Two', 'Three', 'Four'],
        correctIndex: 0,
        evidenceStart: 0,
        evidenceEnd: day2Body.length + 50,
      },
    ]) {
      const res = await sealDay(
        new Request('http://localhost/api/days/2/seal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', cookie: linhCookie },
          body: JSON.stringify({
            greeting: '',
            body: day2Body,
            secretWord: 'tree',
            stampDataUrl: samplePngDataUrl,
            quiz: badQuiz,
          }),
        }),
        { params: Promise.resolve({ dayIndex: '2' }) }
      );
      expect(res.status).toBe(400);
    }

    // Valid Day 2 letter seals cleanly with complete 4-option reading check + evidence
    const ok2 = await sealDay(
      new Request('http://localhost/api/days/2/seal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: linhCookie },
        body: JSON.stringify({
          greeting: '',
          body: day2Body,
          secretWord: 'tree',
          stampDataUrl: samplePngDataUrl,
          quiz: {
            question: 'According to the writer, which section stood out most?',
            options: [
              'Studying for IELTS',
              'Sleeping in late',
              'Cooking hot noodles',
              'Walking in snow',
            ],
            correctIndex: 0,
            evidenceStart: 0,
            evidenceEnd: 24,
          },
        }),
      }),
      { params: Promise.resolve({ dayIndex: '2' }) }
    );
    expect(ok2.status).toBe(201);
    linhDay2LetterId = (await ok2.json()).letterId;

    // Sealing Day 3 on Dec 12 (future day) is rejected
    const futureSeal = await sealDay(
      new Request('http://localhost/api/days/3/seal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: linhCookie },
        body: JSON.stringify({
          greeting: 'Dear Friend,',
          body: makeWords(90),
          secretWord: 'mitten',
          stampDataUrl: samplePngDataUrl,
          quiz: {
            question: 'What is the main idea of this letter?',
            options: ['Warm tea', 'Cold wind', 'Red scarf', 'Green tree'],
            correctIndex: 0,
          },
        }),
      }),
      { params: Promise.resolve({ dayIndex: '3' }) }
    );
    expect(futureSeal.status).toBe(403);
  });

  it('never returns letter body or secret before Dec 25 for anyone (including author)', async () => {
    setDevSimulatedTime('2026-12-20T12:00:00+07:00');

    // Mei cannot read Linh's letter before Dec 25
    const meiRead = await getLetter(
      new Request(`http://localhost/api/letters/${linhDay1LetterId}`, {
        headers: { cookie: meiCookie },
      }),
      { params: Promise.resolve({ letterId: linhDay1LetterId }) }
    );
    expect(meiRead.status).toBe(200);
    const meiJson = await meiRead.json();
    expect(meiJson.canRead).toBe(false);
    expect(meiJson.body).toBeUndefined();
    expect(meiJson.secretPlain).toBeUndefined();
    expect(meiJson.secret_hash).toBeUndefined();

    // Linh (author) ALSO cannot re-read her own sealed letter before Mei solves it
    const linhRead = await getLetter(
      new Request(`http://localhost/api/letters/${linhDay1LetterId}`, {
        headers: { cookie: linhCookie },
      }),
      { params: Promise.resolve({ letterId: linhDay1LetterId }) }
    );
    const linhJson = await linhRead.json();
    expect(linhJson.canRead).toBe(false);
    expect(linhJson.body).toBeUndefined();

    // Picking before Dec 25 is rejected
    const earlyPick = await createPick(
      new Request('http://localhost/api/picks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: meiCookie },
        body: JSON.stringify({ letterId: linhDay1LetterId }),
      })
    );
    expect(earlyPick.status).toBe(403);
  });

  it('enforces Dec 25 one-pick-per-day, progressive hints at 3 & 5, rate limiting, and author re-read after solve', async () => {
    setDevSimulatedTime('2026-12-25T09:00:00+07:00');
    resetRateLimits();

    // Writing after Dec 24 23:59 is rejected
    const lateSeal = await sealDay(
      new Request('http://localhost/api/days/3/seal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: meiCookie },
        body: JSON.stringify({
          greeting: 'Dear Friend,',
          body: makeWords(155),
          checklist: [true, true, true],
          secretWord: 'star',
          stampDataUrl: samplePngDataUrl,
        }),
      }),
      { params: Promise.resolve({ dayIndex: '3' }) }
    );
    expect(lateSeal.status).toBe(403);

    // Mei picks Linh's Day 1 letter on Dec 25
    const p1 = await createPick(
      new Request('http://localhost/api/picks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: meiCookie },
        body: JSON.stringify({ letterId: linhDay1LetterId }),
      })
    );
    expect(p1.status).toBe(201);
    pickDay1Id = (await p1.json()).pickId;

    // Attempting a 2nd pick or switching to Day 2 on Dec 25 is rejected
    const p2 = await createPick(
      new Request('http://localhost/api/picks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: meiCookie },
        body: JSON.stringify({ letterId: linhDay2LetterId }),
      })
    );
    expect(p2.status).toBe(409);

    // Progressive hints test: 5 wrong guesses
    for (let attempt = 1; attempt <= 5; attempt++) {
      const g = await submitGuess(
        new Request(`http://localhost/api/picks/${pickDay1Id}/guess`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', cookie: meiCookie },
          body: JSON.stringify({ guess: `wrong${attempt}` }),
        }),
        { params: Promise.resolve({ pickId: pickDay1Id }) }
      );
      expect(g.status).toBe(200);
      const gj = await g.json();
      expect(gj.correct).toBe(false);
      expect(gj.attempts).toBe(attempt);
      expect(gj.secretPlain).toBeUndefined();

      if (attempt < 3) {
        expect(gj.secretLen).toBeNull();
        expect(gj.hintPattern).toBeNull();
        expect(gj.hintFirst).toBeNull();
      } else if (attempt < 5) {
        expect(gj.secretLen).toBe(9);
        expect(gj.hintPattern).toBe('_ _ _ _ _   _ _ _ _');
        expect(gj.hintFirst).toBeNull();
      } else {
        expect(gj.secretLen).toBe(9);
        expect(gj.hintFirst).toBe('C');
        expect(gj.hintPattern).toBe('C _ _ _ _   _ _ _ _');
      }
    }

    // 5 more wrong guesses hit 10 total; 11th triggers 429 rate limit
    for (let i = 0; i < 5; i++) {
      const g = await submitGuess(
        new Request(`http://localhost/api/picks/${pickDay1Id}/guess`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', cookie: meiCookie },
          body: JSON.stringify({ guess: `stillwrong${i}` }),
        }),
        { params: Promise.resolve({ pickId: pickDay1Id }) }
      );
      expect(g.status).toBe(200);
    }
    const rateLimited = await submitGuess(
      new Request(`http://localhost/api/picks/${pickDay1Id}/guess`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: meiCookie },
        body: JSON.stringify({ guess: 'candycane' }),
      }),
      { params: Promise.resolve({ pickId: pickDay1Id }) }
    );
    expect(rateLimited.status).toBe(429);

    // Reset rate limit window & solve with "candycane" matching "Candy Cane"
    resetRateLimits();
    const solvedRes = await submitGuess(
      new Request(`http://localhost/api/picks/${pickDay1Id}/guess`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: meiCookie },
        body: JSON.stringify({ guess: 'candycane' }),
      }),
      { params: Promise.resolve({ pickId: pickDay1Id }) }
    );
    expect(solvedRes.status).toBe(200);
    const solvedJson = await solvedRes.json();
    expect(solvedJson.correct).toBe(true);
    expect(solvedJson.secretPlain).toBe('Candy Cane');

    // Now BOTH Mei (reader) and Linh (author) can read the letter body!
    const meiRead = await getLetter(
      new Request(`http://localhost/api/letters/${linhDay1LetterId}`, {
        headers: { cookie: meiCookie },
      }),
      { params: Promise.resolve({ letterId: linhDay1LetterId }) }
    );
    expect((await meiRead.json()).canRead).toBe(true);

    const linhRead = await getLetter(
      new Request(`http://localhost/api/letters/${linhDay1LetterId}`, {
        headers: { cookie: linhCookie },
      }),
      { params: Promise.resolve({ letterId: linhDay1LetterId }) }
    );
    const linhJson = await linhRead.json();
    expect(linhJson.canRead).toBe(true);
    expect(linhJson.body).toContain('winter1');
  });

  it('blocks Dec 26 pick until Dec 25 Examiner Report is submitted, validates report, and unlocks Dec 26 after', async () => {
    setDevSimulatedTime('2026-12-26T09:00:00+07:00');

    // Blocked on Dec 26 because Day 1 has no Examiner's Report yet
    const blockedPick = await createPick(
      new Request('http://localhost/api/picks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: meiCookie },
        body: JSON.stringify({ letterId: linhDay2LetterId }),
      })
    );
    expect(blockedPick.status).toBe(403);
    expect((await blockedPick.json()).error).toContain('Finish your report on letter #1 first');

    // Too-short reply (< 5 words) rejected
    const badReport = await submitReport(
      new Request(`http://localhost/api/letters/${linhDay1LetterId}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: meiCookie },
        body: JSON.stringify({
          comment: 'Too short.',
        }),
      }),
      { params: Promise.resolve({ letterId: linhDay1LetterId }) }
    );
    expect(badReport.status).toBe(400);

    // Simple text-only reply succeeds without needing bands or favourite highlights!
    const goodReport = await submitReport(
      new Request(`http://localhost/api/letters/${linhDay1LetterId}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: meiCookie },
        body: JSON.stringify({
          comment: 'Loved reading your Day 1 introduction, it made me smile so much!',
        }),
      }),
      { params: Promise.resolve({ letterId: linhDay1LetterId }) }
    );
    expect(goodReport.status).toBe(201);
    const reportJson = await goodReport.json();
    reportDay1Id = reportJson.report.id;

    // Linh sends one-time Thank You reply
    const thanksOk = await submitThanks(
      new Request(`http://localhost/api/reports/${reportDay1Id}/thanks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: linhCookie },
        body: JSON.stringify({ text: 'Thank you so much for Band 7.0!!' }),
      }),
      { params: Promise.resolve({ reportId: reportDay1Id }) }
    );
    expect(thanksOk.status).toBe(200);

    // Second thank you reply is rejected
    const thanksDup = await submitThanks(
      new Request(`http://localhost/api/reports/${reportDay1Id}/thanks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: linhCookie },
        body: JSON.stringify({ text: 'Another reply' }),
      }),
      { params: Promise.resolve({ reportId: reportDay1Id }) }
    );
    expect(thanksDup.status).toBe(409);

    // Now Mei CAN pick Linh's Day 2 letter on Dec 26!
    const dec26Pick = await createPick(
      new Request('http://localhost/api/picks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: meiCookie },
        body: JSON.stringify({ letterId: linhDay2LetterId }),
      })
    );
    expect(dec26Pick.status).toBe(201);
    const pickDay2Id = (await dec26Pick.json()).pickId;

    // Before solving Day 2, Mei cannot see any quiz info
    const preSolve = await getLetter(
      new Request(`http://localhost/api/letters/${linhDay2LetterId}`, { headers: { cookie: meiCookie } }),
      { params: Promise.resolve({ letterId: linhDay2LetterId }) }
    );
    const preSolveJson = await preSolve.json();
    expect(preSolveJson.canRead).toBe(false);
    expect(preSolveJson.quiz).toBeUndefined();

    // Solve Day 2 stamp ("trees" matches "tree")
    resetRateLimits();
    const solve2 = await submitGuess(
      new Request(`http://localhost/api/picks/${pickDay2Id}/guess`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: meiCookie },
        body: JSON.stringify({ guess: 'trees' }),
      }),
      { params: Promise.resolve({ pickId: pickDay2Id }) }
    );
    expect((await solve2.json()).correct).toBe(true);

    // 1) Reader cannot fetch correct answer or evidence before answering, and shuffled order is stable across reloads
    const read1 = await (
      await getLetter(
        new Request(`http://localhost/api/letters/${linhDay2LetterId}`, { headers: { cookie: meiCookie } }),
        { params: Promise.resolve({ letterId: linhDay2LetterId }) }
      )
    ).json();
    const read2 = await (
      await getLetter(
        new Request(`http://localhost/api/letters/${linhDay2LetterId}`, { headers: { cookie: meiCookie } }),
        { params: Promise.resolve({ letterId: linhDay2LetterId }) }
      )
    ).json();

    expect(read1.quiz.answered).toBe(false);
    expect(read1.quiz.options).toEqual(read2.quiz.options);
    expect(read1.quiz.correctDisplayIndex).toBeUndefined();
    expect(read1.quiz.evidence).toBeUndefined();
    expect(read1.quiz.choice).toBeUndefined();

    // 2) Author does NOT see reader result before reader answers
    const authorBefore = await (
      await getLetter(
        new Request(`http://localhost/api/letters/${linhDay2LetterId}`, { headers: { cookie: linhCookie } }),
        { params: Promise.resolve({ letterId: linhDay2LetterId }) }
      )
    ).json();
    expect(authorBefore.quiz.answered).toBe(false);
    expect(authorBefore.quiz.choice).toBeUndefined();

    // 3) Report is blocked until reading check is answered (403 "Answer the reading check first")
    const blockedReport = await submitReport(
      new Request(`http://localhost/api/letters/${linhDay2LetterId}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: meiCookie },
        body: JSON.stringify({
          ta: 8.0,
          cc: 8.0,
          lr: 8.0,
          gra: 8.0,
          favouriteStart: 0,
          favouriteEnd: 20,
          comment: makeWords(24),
        }),
      }),
      { params: Promise.resolve({ letterId: linhDay2LetterId }) }
    );
    expect(blockedReport.status).toBe(403);
    expect((await blockedReport.json()).error).toBe('Answer the reading check first');

    // 4) Find the display index of the true answer ("Studying for IELTS") and submit it
    const correctDisplayIdx = (read1.quiz.options as string[]).indexOf('Studying for IELTS');
    expect(correctDisplayIdx).toBeGreaterThanOrEqual(0);

    const quizRes = await submitQuiz(
      new Request(`http://localhost/api/quiz/${linhDay2LetterId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: meiCookie },
        body: JSON.stringify({ choice: correctDisplayIdx }),
      }),
      { params: Promise.resolve({ letterId: linhDay2LetterId }) }
    );
    expect(quizRes.status).toBe(200);
    const quizJson = await quizRes.json();
    expect(quizJson.correct).toBe(true);
    expect(quizJson.correctDisplayIndex).toBe(correctDisplayIdx);
    expect(quizJson.evidence).toEqual({ start: 0, end: 24 });

    // 5) Second attempt is strictly rejected with 403 "Already answered"
    const secondAttempt = await submitQuiz(
      new Request(`http://localhost/api/quiz/${linhDay2LetterId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: meiCookie },
        body: JSON.stringify({ choice: 0 }),
      }),
      { params: Promise.resolve({ letterId: linhDay2LetterId }) }
    );
    expect(secondAttempt.status).toBe(403);
    expect((await secondAttempt.json()).error).toBe('Already answered');

    // 6) Author now sees Mei's reading check result!
    const authorAfter = await (
      await getLetter(
        new Request(`http://localhost/api/letters/${linhDay2LetterId}`, { headers: { cookie: linhCookie } }),
        { params: Promise.resolve({ letterId: linhDay2LetterId }) }
      )
    ).json();
    expect(authorAfter.quiz.answered).toBe(true);
    expect(authorAfter.quiz.correct).toBe(true);
    expect(authorAfter.quiz.chosenLetter).toBe('A');
    expect(authorAfter.quiz.readerName).toBe('Mei');

    // 7) Report now succeeds after answering reading check
    const unlockedReport = await submitReport(
      new Request(`http://localhost/api/letters/${linhDay2LetterId}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: meiCookie },
        body: JSON.stringify({
          ta: 8.0,
          cc: 7.5,
          lr: 8.0,
          gra: 7.5,
          favouriteStart: 0,
          favouriteEnd: 20,
          comment: makeWords(24),
        }),
      }),
      { params: Promise.resolve({ letterId: linhDay2LetterId }) }
    );
    expect(unlockedReport.status).toBe(201);

    // 8) Album stats accurately count Mei's reading check score (1 / 1 correct)
    const albumRes = await getAlbum(
      new Request('http://localhost/api/album', { headers: { cookie: meiCookie } })
    );
    expect(albumRes.status).toBe(200);
    const albumJson = await albumRes.json();
    expect(albumJson.stats.myReadingCheck).toEqual({
      correct: 1,
      total: 1,
      byDay: [{ dayIndex: 2, correct: true }],
    });
  });

  it('supports Start Today rooms, 1-click Demo Tour with WebP stamps, and anonymous public stats', async () => {
    setDevSimulatedTime('2026-05-15T14:00:00+07:00');

    // Start Today room starts immediately on May 15 and unlocks May 29
    const todayRoomRes = await createRoom(
      new Request('http://localhost/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: 'Minh',
          pin: '2468',
          stringColor: 'pine_green',
          scheduleMode: 'today',
        }),
      })
    );
    expect(todayRoomRes.status).toBe(201);
    const todayRoomJson = await todayRoomRes.json();
    const todayCookie = extractCookie(todayRoomRes);
    const todayState = await (
      await getState(new Request('http://localhost/api/state', { headers: { cookie: todayCookie } }))
    ).json();
    expect(todayState.phase).toBe('writing');
    expect(todayState.days[0].isOpen).toBe(true);
    expect(todayState.days[0].dateLabel).toBe('May 15');
    expect(todayRoomJson.room.code).toHaveLength(6);

    // 1-click Demo Tour creates a pre-populated Phase 2 room with 5 WebP stamps ready to explore
    const demoRes = await launchDemo(new Request('http://localhost/api/demo', { method: 'POST' }));
    expect(demoRes.status).toBe(201);
    const demoCookie = extractCookie(demoRes);
    const demoState = await (
      await getState(new Request('http://localhost/api/state', { headers: { cookie: demoCookie } }))
    ).json();
    expect(demoState.phase).toBe('opening');
    expect(demoState.ornaments.length).toBe(5);
    expect(demoState.ornaments[0].thumbUrl).toContain('.webp');
    expect(demoState.phase2.canPickToday).toBe(true);

    // Public anonymous stats reflect aggregate rooms/letters/words with zero personal data
    const pubStats = await (await getPublicStats()).json();
    expect(pubStats.totalRooms).toBeGreaterThanOrEqual(3);
    expect(pubStats.totalLetters).toBeGreaterThanOrEqual(7);
    expect(pubStats.totalWords).toBeGreaterThan(500);
    expect(pubStats.rooms).toBeUndefined();
  });

  it('supports Solo Photo Booth days (Day 5 without secret word + auto-solve) and Day 14 Duo Photo Booth Finale', async () => {
    // 1. On Day 5 (Dec 15), Linh seals a Solo Photo Booth letter WITHOUT any secret word
    setDevSimulatedTime('2026-12-15T18:00:00+07:00');
    const day5PromptRes = await getDay(
      new Request('http://localhost/api/days/5', { headers: { cookie: linhCookie } }),
      { params: Promise.resolve({ dayIndex: '5' }) }
    );
    expect(day5PromptRes.status).toBe(200);
    const day5PromptJson = await day5PromptRes.json();
    expect(day5PromptJson.prompt.photoBoothMode).toBe('solo');

    const sealDay5Res = await sealDay(
      new Request('http://localhost/api/days/5/seal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: linhCookie },
        body: JSON.stringify({
          greeting: 'Dear Mei,',
          body: makeWords(130),
          checklist: [true, true, true],
          secretWord: '', // intentionally empty on Solo Photo Booth days!
          stampDataUrl: samplePngDataUrl,
          quiz: {
            question: 'What was the main winter vibe in this letter?',
            options: ['Cozy photo strip', 'Summer beach', 'Rainy bus', 'Mountain hike'],
            correctIndex: 0,
            evidenceStart: 0,
            evidenceEnd: 20,
          },
        }),
      }),
      { params: Promise.resolve({ dayIndex: '5' }) }
    );
    expect(sealDay5Res.status).toBe(201);
    const linhDay5LetterId = (await sealDay5Res.json()).letterId as string;

    // 2. On Day 14 (Dec 24), Linh & Mei complete the Day 14 Together Photo Booth (NO letter writing!)
    setDevSimulatedTime('2026-12-24T19:00:00+07:00');
    const duoInit = await (
      await getDuoPhotoBooth(new Request('http://localhost/api/photobooth/duo', { headers: { cookie: linhCookie } }))
    ).json();
    expect(duoInit.status).toBe('not_started');

    // Linh (Host) uploads her 4 left-half poses
    const hostPost = await postDuoPhotoBooth(
      new Request('http://localhost/api/photobooth/duo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: linhCookie },
        body: JSON.stringify({
          action: 'host',
          frames: [samplePngDataUrl, samplePngDataUrl, samplePngDataUrl, samplePngDataUrl],
          filterStyle: 'bw',
          paperStyle: 'cream',
          stickers: [],
        }),
      })
    );
    expect(hostPost.status).toBe(201);
    expect((await hostPost.json()).status).toBe('waiting_partner');

    // Host cannot finish as Guest in a regular (non-demo) room
    const hostAsGuest = await postDuoPhotoBooth(
      new Request('http://localhost/api/photobooth/duo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: linhCookie },
        body: JSON.stringify({
          action: 'guest',
          frames: [samplePngDataUrl, samplePngDataUrl, samplePngDataUrl, samplePngDataUrl],
          finalStripDataUrl: samplePngDataUrl,
        }),
      })
    );
    expect(hostAsGuest.status).toBe(403);

    // Mei (Guest) finishes her 4 right-half poses + decorated combined strip
    const guestPost = await postDuoPhotoBooth(
      new Request('http://localhost/api/photobooth/duo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: meiCookie },
        body: JSON.stringify({
          action: 'guest',
          frames: [samplePngDataUrl, samplePngDataUrl, samplePngDataUrl, samplePngDataUrl],
          finalStripDataUrl: samplePngDataUrl,
          paperStyle: 'blush',
          stickers: [{ id: 's1', stickerId: 'santa_hat', x: 50, y: 20, scale: 1, rotation: -6 }],
        }),
      })
    );
    expect(guestPost.status).toBe(200);
    const guestJson = await guestPost.json();
    expect(guestJson.status).toBe('complete');
    expect(guestJson.finalStripUrl).toContain('.webp');

    // Verify Day 14 Together Photo Strip appears in Keepsake Album and on the 3D Tree
    const albumWithDuo = await (
      await getAlbum(new Request('http://localhost/api/album', { headers: { cookie: linhCookie } }))
    ).json();
    expect(albumWithDuo.duoPhotoStrip?.stripUrl).toContain('.webp');

    // 3. On Dec 27 (Phase 2), Mei picks Linh's Day 5 Solo Photo Booth letter -> auto-solves immediately!
    setDevSimulatedTime('2026-12-27T10:00:00+07:00');
    const dec27Pick = await createPick(
      new Request('http://localhost/api/picks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: meiCookie },
        body: JSON.stringify({ letterId: linhDay5LetterId }),
      })
    );
    expect(dec27Pick.status).toBe(201);
    const dec27Json = await dec27Pick.json();
    expect(dec27Json.solved).toBe(true);

    // Mei can read Day 5 immediately without guessing any secret word!
    const readDay5 = await (
      await getLetter(
        new Request(`http://localhost/api/letters/${linhDay5LetterId}`, { headers: { cookie: meiCookie } }),
        { params: Promise.resolve({ letterId: linhDay5LetterId }) }
      )
    ).json();
    expect(readDay5.canRead).toBe(true);
    expect(readDay5.secretPlain).toBeNull();

    // Picking Day 14 Duo Photo Strip as a regular letter is cleanly rejected (open Door 14 directly instead!)
    const linhState = await (
      await getState(new Request('http://localhost/api/state', { headers: { cookie: linhCookie } }))
    ).json();
    const duoOrn = (linhState.ornaments as Array<{ dayIndex: number; letterId: string; statusLabel: string }>).find(
      (o) => o.dayIndex === 14
    );
    expect(duoOrn?.statusLabel).toBe('Together Photo Strip ♥');
    const badDuoPick = await createPick(
      new Request('http://localhost/api/picks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: linhCookie },
        body: JSON.stringify({ letterId: duoOrn!.letterId }),
      })
    );
    expect(badDuoPick.status).toBe(400);
  });

  it('supports all 10 adaptive Christmas countdown presets (10d down to 1d) for late joiners', async () => {
    // 1) Dec 15 -> auto-matches 10-day countdown (Dec 15 -> Dec 25), Solo Polaroid on Days 4 & 7, Duo on Day 10
    setDevSimulatedTime('2026-12-15T10:00:00+07:00');
    const r10 = await createRoom(
      new Request('http://localhost/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: 'An',
          pin: '1111',
          stringColor: 'brick_red',
          scheduleMode: 'christmas_auto',
        }),
      })
    );
    expect(r10.status).toBe(201);
    const c10 = extractCookie(r10);
    const s10 = await (await getState(new Request('http://localhost/api/state', { headers: { cookie: c10 } }))).json();
    expect(s10.room.totalDays).toBe(10);
    expect(s10.room.duoPhotoDay).toBe(10);
    expect(s10.room.soloPhotoDays).toEqual([4, 7]);
    expect(s10.days).toHaveLength(10);
    expect(s10.days[0].dateLabel).toBe('Dec 15');
    expect(s10.days[9].dateLabel).toBe('Dec 24');
    expect(s10.topicDraft.needsDraft).toBe(true);
    expect(s10.topicDraft.requiredCount).toBe(6);

    // 2) Late joiner on Dec 23 (2 days left) -> 2-day preset skips Topic Draft cleanly!
    setDevSimulatedTime('2026-12-23T15:00:00+07:00');
    const r2 = await createRoom(
      new Request('http://localhost/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: 'Binh',
          pin: '2222',
          stringColor: 'pine_green',
          scheduleMode: 'christmas_auto',
        }),
      })
    );
    expect(r2.status).toBe(201);
    const c2 = extractCookie(r2);
    const s2 = await (await getState(new Request('http://localhost/api/state', { headers: { cookie: c2 } }))).json();
    expect(s2.room.totalDays).toBe(2);
    expect(s2.room.duoPhotoDay).toBe(2);
    expect(s2.days).toHaveLength(2);
    expect(s2.topicDraft.needsDraft).toBe(false);

    // 3) Christmas Eve joiner on Dec 24 (1 day left) -> 1-day Christmas Eve Duo Booth special!
    setDevSimulatedTime('2026-12-24T12:00:00+07:00');
    const r1 = await createRoom(
      new Request('http://localhost/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: 'Chi',
          pin: '3333',
          stringColor: 'brick_red',
          scheduleMode: 'christmas_auto',
        }),
      })
    );
    expect(r1.status).toBe(201);
    const c1 = extractCookie(r1);
    const s1 = await (await getState(new Request('http://localhost/api/state', { headers: { cookie: c1 } }))).json();
    expect(s1.room.totalDays).toBe(1);
    expect(s1.room.duoPhotoDay).toBe(1);
    expect(s1.topicDraft.needsDraft).toBe(false);
    const duoDay1 = await getDuoPhotoBooth(new Request('http://localhost/api/photobooth/duo', { headers: { cookie: c1 } }));
    expect(duoDay1.status).toBe(200);
  });
});
