import { NextResponse } from 'next/server';
import { buildSessionCookieHeader, createSessionToken, hashPin } from '@/lib/auth';
import { generateRoomCode, hashSecretWord } from '@/lib/cryptoHelpers';
import { getStore } from '@/lib/db';
import { checkGuessRateLimit } from '@/lib/rateLimit';
import { countWords, extractSecretHints } from '@/lib/rules';
import { generateDemoStampBuffer, saveStampWithThumbnail } from '@/lib/storage';
import { getCalendarDateVN, getServerNow } from '@/lib/time';

/**
 * POST /api/demo
 * 1-click Interactive Portfolio Demo Tour:
 * Creates an isolated pre-populated 2-person room already in Opening Phase so recruiters
 * and curious visitors can experience the 3D Crayon Christmas Tree, Wax Seal Envelope Flip,
 * Secret Word Guessing ("snowman" / "cocoa"), IELTS Reading Check, Penfriend Note, and
 * Keepsake Album immediately without needing a second player!
 */
export async function POST(req: Request) {
  try {
    if (process.env.NODE_ENV !== 'test') {
      const ip =
        req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
        req.headers.get('x-real-ip') ||
        'local';
      const limit = checkGuessRateLimit(`demo-create:${ip}`, Date.now(), 10, 60 * 60 * 1000);
      if (!limit.allowed) {
        return NextResponse.json(
          { error: 'Too many demo rooms created recently. Please try again in a bit.' },
          { status: 429 }
        );
      }
    }

    const now = getServerNow(req.headers.get('cookie'));
    const todayStr = getCalendarDateVN(now);
    const unlockDate = new Date(`${todayStr}T00:00:00+07:00`);
    // 14 days before yesterday so Phase 2 is active today and Day 1 was opened yesterday!
    const unlockAt = new Date(unlockDate.getTime() - 24 * 60 * 60 * 1000);
    const startAt = new Date(unlockAt.getTime() - 14 * 24 * 60 * 60 * 1000);
    const yesterdayStr = getCalendarDateVN(unlockAt);

    const store = getStore();
    let code = `DM${generateRoomCode().slice(0, 4)}`;
    for (let i = 0; i < 5; i++) {
      if (!(await store.getRoomByCode(code))) break;
      code = `DM${generateRoomCode().slice(0, 4)}`;
    }

    const room = await store.createRoom({
      code,
      start_at: startAt.toISOString(),
      unlock_at: unlockAt.toISOString(),
    });

    const demoSchedule = ['14', '09', '25', '01', '20', '13', '02', '28', '10', '19', '21', '12'];
    await store.setRoomTopicSchedule(room.id, demoSchedule);

    const pinHash = await hashPin('1234');
    const alex = await store.createMember({
      room_id: room.id,
      display_name: 'Alex',
      pin_hash: pinHash,
      string_color: 'brick_red',
    });
    const linh = await store.createMember({
      room_id: room.id,
      display_name: 'Linh',
      pin_hash: pinHash,
      string_color: 'pine_green',
    });

    const pickedAt = startAt.toISOString();
    await store.setMemberTopicPicks(alex.id, ['01', '09', '13', '14', '20', '25', '28', '12'], pickedAt);
    await store.setMemberTopicPicks(linh.id, ['02', '09', '10', '14', '19', '21', '25', '12'], pickedAt);

    // Generate crisp real WebP stamps for the demo ornaments
    const [stLinh1, stLinh2, stLinh3, stAlex1, stAlex2] = await Promise.all([
      generateDemoStampBuffer(1, '#DCE8DF', 'tree').then((b) =>
        saveStampWithThumbnail(room.id, linh.id, 1, b)
      ),
      generateDemoStampBuffer(2, '#DCE6F2', 'snowman').then((b) =>
        saveStampWithThumbnail(room.id, linh.id, 2, b)
      ),
      generateDemoStampBuffer(3, '#F4DFD6', 'cocoa').then((b) =>
        saveStampWithThumbnail(room.id, linh.id, 3, b)
      ),
      generateDemoStampBuffer(1, '#F6E8C3', 'star').then((b) =>
        saveStampWithThumbnail(room.id, alex.id, 1, b)
      ),
      generateDemoStampBuffer(2, '#E9DFEC', 'mitten').then((b) =>
        saveStampWithThumbnail(room.id, alex.id, 2, b)
      ),
    ]);

    const linhDay1Body =
      "I'm writing to introduce myself from a chilly evening in Hanoi! My name is Linh, I'm a university student preparing for IELTS while trying to survive winter mornings without pressing snooze five times. On a typical day, I brew a strong cup of Vietnamese milk coffee, listen to lo-fi piano tracks, and study near my favourite sunlit window. I'm really looking forward to practising English writing together and swapping silly hand-drawn crayon stamps every night. Here are four quick facts about me — one is a lie: I once learned to juggle three tangerines, I have visited Iceland in winter, I own six ceramic mugs, and I can cook pho from scratch.";

    const linhDay2Body =
      "The pie chart illustrates how I divided my free time across four main activities this year. Overall, sleeping in accounted for the largest share at forty percent, while scrolling on my phone took the smallest proportion after I moved my charger across the bedroom. Studying English for IELTS represented about a quarter of my spare hours, nearly twice as much as the fifteen percent spent scrolling. The remaining twenty percent belonged to other cosy hobbies such as sketching tiny winter postcards and trying new roasted chestnut stalls on windy evenings. Compared with last year, my routine felt calmer and far more deliberate.";
    const evSentence = 'Studying English for IELTS represented about a quarter of my spare hours, nearly twice as much as the fifteen percent spent scrolling.';
    const evStart = linhDay2Body.indexOf(evSentence);
    const evEnd = evStart + evSentence.length;

    const linhDay3Body =
      "I am so excited about your winter visit! If you come to Hanoi in December, you simply cannot leave without trying hot grilled banh mi with spiced honey butter and a steaming cup of egg coffee. It is crispy on the outside and wonderfully soft inside, while the creamy foam tastes like melted tiramisu. The best place to find it is a tiny tucked-away alley near Hoan Kiem Lake where the wooden stools wobble slightly and everyone laughs under yellow streetlamps. Bring a warm scarf — we will sit right by the charcoal stove and practice our vocabulary over snacks!";
    const ev3Sentence = 'The best place to find it is a tiny tucked-away alley near Hoan Kiem Lake where the wooden stools wobble slightly and everyone laughs under yellow streetlamps.';
    const ev3Start = linhDay3Body.indexOf(ev3Sentence);
    const ev3End = ev3Start + ev3Sentence.length;

    const alexDay1Body =
      "Hello from Shanghai! I'm Alex, an architecture student who spends way too many late nights building cardboard scale models and listening to rain sounds. On a typical day, I bike past plane trees lined with golden leaves, review vocabulary flashcards on the metro, and unwind with oolong tea before midnight. I joined Night Post because writing to a real penfriend makes English feel alive instead of mechanical. Four quick facts about me (spot the lie!): I sketch cafés in a pocket notebook, I speak three dialects, I have run a full marathon in Antarctica, and I bake cinnamon rolls every Sunday.";

    const alexDay2Body =
      "Looking back at my free-time pie chart this year, studying took up the largest slice at thirty-five percent, closely followed by sleeping in on rainy weekends at thirty percent. Scrolling online accounted for twenty percent, whereas the remaining fifteen percent went to cycling along the riverfront and painting tiny watercolours. Overall, the distribution was much more balanced than I expected, even if my Sunday naps steadily grew longer whenever the temperature dropped below ten degrees.";

    const sealTime = new Date(startAt.getTime() + 2 * 24 * 60 * 60 * 1000).toISOString();
    const secretFields = (word: string) => {
      const { secretLen, hintFirst } = extractSecretHints(word);
      return {
        secret_hash: hashSecretWord(word),
        secret_plain: word,
        secret_len: secretLen,
        hint_first: hintFirst,
      };
    };

    const linhL1 = await store.sealLetter({
      room_id: room.id,
      author_id: linh.id,
      day_index: 1,
      greeting: 'Dear Alex,',
      body: linhDay1Body,
      word_count: countWords(linhDay1Body),
      checklist: [true, true, true],
      stamp_path: stLinh1.stampPath,
      thumb_path: stLinh1.thumbPath,
      ...secretFields('tree'),
      lie_index: 1,
      lie_facts: [
        'I once learned to juggle three tangerines',
        'I have visited Iceland in winter',
        'I own six ceramic mugs',
        'I can cook pho from scratch',
      ],
      sealed_at: sealTime,
      updated_at: sealTime,
    });

    // Day 2 from Linh (UNOPENED — ready to pluck from 3D tree! Secret word: "snowman")
    await store.sealLetter({
      room_id: room.id,
      author_id: linh.id,
      day_index: 2,
      greeting: '',
      body: linhDay2Body,
      word_count: countWords(linhDay2Body),
      checklist: [true, true, true],
      stamp_path: stLinh2.stampPath,
      thumb_path: stLinh2.thumbPath,
      ...secretFields('snowman'),
      lie_index: null,
      lie_facts: null,
      quiz_question: 'According to the writer, how did studying compare with scrolling?',
      quiz_options: [
        'Studying took nearly double the time spent scrolling',
        'Scrolling accounted for the largest slice of the chart',
        'Studying and scrolling took an equal share of time',
        'The writer stopped studying to sketch winter postcards',
      ],
      quiz_correct: 0,
      quiz_evidence_start: evStart,
      quiz_evidence_end: evEnd,
      sealed_at: sealTime,
      updated_at: sealTime,
    });

    // Day 3 from Linh (UNOPENED — secret word: "mug", Vietnamese Telex-safe!)
    await store.sealLetter({
      room_id: room.id,
      author_id: linh.id,
      day_index: 3,
      greeting: 'Dear Friend,',
      body: linhDay3Body,
      word_count: countWords(linhDay3Body),
      checklist: [true, true, true],
      stamp_path: stLinh3.stampPath,
      thumb_path: stLinh3.thumbPath,
      ...secretFields('mug'),
      lie_index: null,
      lie_facts: null,
      quiz_question: 'Where does the writer recommend trying the winter snack?',
      quiz_options: [
        'A small hidden lane near Hoan Kiem Lake',
        'A busy shopping mall downtown',
        'The writer’s university cafeteria',
        'A riverside bakery open only at dawn',
      ],
      quiz_correct: 0,
      quiz_evidence_start: ev3Start,
      quiz_evidence_end: ev3End,
      sealed_at: sealTime,
      updated_at: sealTime,
    });

    const alexL1 = await store.sealLetter({
      room_id: room.id,
      author_id: alex.id,
      day_index: 1,
      greeting: 'Dear Linh,',
      body: alexDay1Body,
      word_count: countWords(alexDay1Body),
      checklist: [true, true, true],
      stamp_path: stAlex1.stampPath,
      thumb_path: stAlex1.thumbPath,
      ...secretFields('star'),
      lie_index: 2,
      lie_facts: [
        'I sketch cafés in a pocket notebook',
        'I speak three dialects',
        'I have run a full marathon in Antarctica',
        'I bake cinnamon rolls every Sunday',
      ],
      sealed_at: sealTime,
      updated_at: sealTime,
    });

    await store.sealLetter({
      room_id: room.id,
      author_id: alex.id,
      day_index: 2,
      greeting: '',
      body: alexDay2Body,
      word_count: countWords(alexDay2Body),
      checklist: [true, true, true],
      stamp_path: stAlex2.stampPath,
      thumb_path: stAlex2.thumbPath,
      ...secretFields('mitten'),
      lie_index: null,
      lie_facts: null,
      quiz_question: 'Which activity accounted for the largest share of Alex’s free time?',
      quiz_options: [
        'Studying took the biggest slice at thirty-five percent',
        'Cycling along the riverfront led the chart',
        'Sleeping in took more than half of the year',
        'Scrolling online was the largest category',
      ],
      quiz_correct: 0,
      quiz_evidence_start: 0,
      quiz_evidence_end: 100,
      sealed_at: sealTime,
      updated_at: sealTime,
    });

    // Yesterday: Alex opened & reviewed Linh's Day 1 letter (so today's pick is OPEN & Album has rich stats!)
    const pickAlex1 = await store.createPick({
      room_id: room.id,
      reader_id: alex.id,
      letter_id: linhL1.id,
      pick_date: yesterdayStr,
      created_at: unlockAt.toISOString(),
    });
    await store.markPickSolved(pickAlex1.id, unlockAt.toISOString());
    await store.setPickLieGuess(pickAlex1.id, 1);
    const favLine1 = 'On a typical day, I brew a strong cup of Vietnamese milk coffee, listen to lo-fi piano tracks, and study near my favourite sunlit window.';
    const f1s = linhDay1Body.indexOf(favLine1);
    await store.createReport({
      letter_id: linhL1.id,
      reader_id: alex.id,
      ta: 8.0,
      cc: 7.5,
      lr: 8.0,
      gra: 7.5,
      overall: 8.0,
      favourite_start: f1s >= 0 ? f1s : 0,
      favourite_end: f1s >= 0 ? f1s + favLine1.length : 45,
      corrections: [],
      comment:
        'Such a warm introduction! Your description of snowy-vibe Hanoi mornings with Vietnamese milk coffee and lo-fi piano made me smile immediately. I totally guessed the Iceland lie right away!',
      sticker: 'hot_cocoa',
      created_at: unlockAt.toISOString(),
    });

    // Yesterday: Linh opened & reviewed Alex's Day 1 letter (gives Alex a live "New note" badge!)
    const pickLinh1 = await store.createPick({
      room_id: room.id,
      reader_id: linh.id,
      letter_id: alexL1.id,
      pick_date: yesterdayStr,
      created_at: unlockAt.toISOString(),
    });
    await store.markPickSolved(pickLinh1.id, unlockAt.toISOString());
    await store.setPickLieGuess(pickLinh1.id, 2);
    const favLineAlex = 'I joined Night Post because writing to a real penfriend makes English feel alive instead of mechanical.';
    const fas = alexDay1Body.indexOf(favLineAlex);
    await store.createReport({
      letter_id: alexL1.id,
      reader_id: linh.id,
      ta: 8.5,
      cc: 8.0,
      lr: 8.0,
      gra: 8.0,
      overall: 8.0,
      favourite_start: fas >= 0 ? fas : 0,
      favourite_end: fas >= 0 ? fas + favLineAlex.length : 45,
      corrections: [],
      comment:
        'Loved reading about your architecture models and oolong tea nights in Shanghai! Your sentence about making English feel alive was my absolute favourite line. Definitely spotted the Antarctica marathon lie!',
      sticker: 'laughing_puppy',
      created_at: unlockAt.toISOString(),
    });

    const token = createSessionToken(alex.id, room.id);
    const res = NextResponse.json(
      {
        room: { id: room.id, code: room.code },
        member: { id: alex.id, displayName: alex.display_name, stringColor: alex.string_color },
        demoHints: { day2Secret: 'snowman', day3Secret: 'mug' },
      },
      { status: 201 }
    );
    res.headers.set('Set-Cookie', buildSessionCookieHeader(token));
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to launch demo.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
