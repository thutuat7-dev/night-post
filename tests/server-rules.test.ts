import fs from 'fs';
import os from 'os';
import path from 'path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { POST as createRoom } from '@/app/api/rooms/route';
import { POST as joinRoom } from '@/app/api/rooms/[code]/join/route';
import { GET as getState } from '@/app/api/state/route';
import { GET as getDay } from '@/app/api/days/[dayIndex]/route';
import { POST as sealDay } from '@/app/api/days/[dayIndex]/seal/route';
import { POST as createPick } from '@/app/api/picks/route';
import { POST as submitGuess } from '@/app/api/picks/[pickId]/guess/route';
import { GET as getLetter } from '@/app/api/letters/[letterId]/route';
import { POST as submitReport } from '@/app/api/letters/[letterId]/report/route';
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

    // Day 1 is open on Dec 11
    const d1 = await getDay(
      new Request('http://localhost/api/days/1', { headers: { cookie: linhCookie } }),
      { params: Promise.resolve({ dayIndex: '1' }) }
    );
    expect(d1.status).toBe(200);
    const d1Json = await d1.json();
    expect(d1Json.prompt.greeting).toBe('Dear Mei,');

    // Day 2 is NOT open on Dec 11
    const d2 = await getDay(
      new Request('http://localhost/api/days/2', { headers: { cookie: linhCookie } }),
      { params: Promise.resolve({ dayIndex: '2' }) }
    );
    expect(d2.status).toBe(403);
    const d2Text = await d2.text();
    expect(d2Text).not.toContain('pie chart');
  });

  it('enforces 150-word minimum, checklist, stamp, secret word, and sealing deadlines', async () => {
    setDevSimulatedTime('2026-12-12T14:00:00+07:00');

    // 149 words MUST be rejected even via direct API call
    const shortRes = await sealDay(
      new Request('http://localhost/api/days/1/seal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: linhCookie },
        body: JSON.stringify({
          greeting: 'Dear Mei,',
          body: makeWords(149),
          checklist: [true, true, true],
          secretWord: 'Candy Cane',
          stampDataUrl: samplePngDataUrl,
          lieIndex: 2,
          lieFacts: ['F1', 'F2', 'F3', 'F4'],
        }),
      }),
      { params: Promise.resolve({ dayIndex: '1' }) }
    );
    expect(shortRes.status).toBe(400);

    // Incomplete checklist rejected
    const uncheckedRes = await sealDay(
      new Request('http://localhost/api/days/1/seal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: linhCookie },
        body: JSON.stringify({
          greeting: 'Dear Mei,',
          body: makeWords(155),
          checklist: [true, false, true],
          secretWord: 'Candy Cane',
          stampDataUrl: samplePngDataUrl,
          lieIndex: 2,
          lieFacts: ['F1', 'F2', 'F3', 'F4'],
        }),
      }),
      { params: Promise.resolve({ dayIndex: '1' }) }
    );
    expect(uncheckedRes.status).toBe(400);

    // Valid Day 1 letter seals cleanly
    const ok1 = await sealDay(
      new Request('http://localhost/api/days/1/seal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: linhCookie },
        body: JSON.stringify({
          greeting: 'Dear Mei,',
          body: makeWords(152),
          checklist: [true, true, true],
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

    // Valid Day 2 letter seals cleanly
    const ok2 = await sealDay(
      new Request('http://localhost/api/days/2/seal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: linhCookie },
        body: JSON.stringify({
          greeting: '',
          body: makeWords(160),
          checklist: [true, true, true],
          secretWord: 'tree',
          stampDataUrl: samplePngDataUrl,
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
          body: makeWords(155),
          checklist: [true, true, true],
          secretWord: 'mitten',
          stampDataUrl: samplePngDataUrl,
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

    // Short comment (< 30 words) rejected
    const badReport = await submitReport(
      new Request(`http://localhost/api/letters/${linhDay1LetterId}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: meiCookie },
        body: JSON.stringify({
          ta: 7.0,
          cc: 7.0,
          lr: 6.5,
          gra: 6.5,
          favouriteStart: 0,
          favouriteEnd: 15,
          comment: 'Too short comment here.',
        }),
      }),
      { params: Promise.resolve({ letterId: linhDay1LetterId }) }
    );
    expect(badReport.status).toBe(400);

    // Valid report succeeds and rounds 6.75 -> 7.0
    const goodReport = await submitReport(
      new Request(`http://localhost/api/letters/${linhDay1LetterId}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: meiCookie },
        body: JSON.stringify({
          ta: 7.0,
          cc: 7.0,
          lr: 6.5,
          gra: 6.5,
          favouriteStart: 0,
          favouriteEnd: 24,
          corrections: [{ start: 0, end: 7, suggestion: 'snowy', note: 'cosy adjective' }],
          comment: makeWords(35),
          sticker: 'hot_cocoa',
        }),
      }),
      { params: Promise.resolve({ letterId: linhDay1LetterId }) }
    );
    expect(goodReport.status).toBe(201);
    const reportJson = await goodReport.json();
    expect(reportJson.report.overall).toBe(7.0);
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
  });
});
