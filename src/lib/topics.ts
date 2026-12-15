import 'server-only';
import {
  DEFAULT_START_AT,
  LONG_MIN_WORDS,
  LONG_TIMER_MINUTES,
  SHORT_MIN_WORDS,
  SHORT_TIMER_MINUTES,
  getPhotoBoothModeForDay,
} from './config';
import { formatDayDateFromStart, isDayOpen } from './time';
import type {
  ChartTemplate,
  ClientDraftTopic,
  ClientPrompt,
  LengthLevel,
  PromptKind,
  TopicFormat,
  TopicHeading,
  TopicTips,
} from './types';

export const TOPIC_DRAFT_PICK_COUNT = 8;

type TopicTag = 'partner' | 'self' | 'fun';

interface ServerTopicDefinition {
  id: string;
  title: string;
  kind: PromptKind;
  level: LengthLevel;
  heading: TopicHeading;
  tag: TopicTag; // SERVER-ONLY — never returned to the client
  situation: string;
  instruction?: string;
  bullets: string[];
  footer: string;
  greetingTemplate?: string;
  greetingEditable?: boolean;
  hasLieMiniGame?: boolean;
  chartTemplate?: ChartTemplate;
  tips: TopicTips;
}

const FOOTER_SHORT_LETTER = 'Write at least 80 words. You do NOT need to write any addresses.';
const FOOTER_LONG_LETTER = 'Write at least 120 words. You do NOT need to write any addresses.';
const FOOTER_CHART = 'Write at least 80 words. (Fill in the small chart first — under 1 minute.)';
const FOOTER_DIARY = 'Write at least 80 words. Begin with "Dear Diary," and today\'s date.';
const FOOTER_TASK2 = 'Give reasons and one example. Write at least 120 words (3 short paragraphs).';

const TASK2_PLAN = [
  'State your opinion clearly',
  'Give one main reason + a real example',
  'Write a brief conclusion',
];

const DIARY_PLAN = [
  'Set the scene with Dear Diary + date',
  'Describe the key moment or detail',
  'Reflect on why it mattered or what comes next',
];

const FIXED_DAY_1: ServerTopicDefinition = {
  id: 'D1',
  title: 'Hello, penfriend',
  kind: 'letter',
  level: 'long',
  heading: 'WRITING TASK 1',
  tag: 'partner',
  situation:
    'You have just been matched with a new penfriend. Write a letter to introduce yourself.',
  instruction: 'Add 4 short facts about yourself — one is a lie.',
  bullets: [
    'tell them who you are and where you live',
    'say what you hope to get from this programme',
  ],
  footer: FOOTER_LONG_LETTER,
  greetingTemplate: 'Dear {penfriend},',
  hasLieMiniGame: true,
  tips: {
    plan: ['hello + who you are', 'where you live / your day', 'your hopes'],
    phrases: [
      "I'm writing to introduce myself…",
      'On a typical day, I…',
      "I'm looking forward to…",
    ],
    watchOut: 'make the lie small and believable.',
  },
};

const FIXED_DAY_14: ServerTopicDefinition = {
  id: 'D14',
  title: 'Looking back',
  kind: 'letter',
  level: 'long',
  heading: 'WRITING TASK 1',
  tag: 'partner',
  situation: 'The programme is ending after 14 days. Write a letter to your penfriend.',
  bullets: [
    'say which of their letters you are most curious to read, and why',
    'suggest how you could stay in touch',
  ],
  footer: FOOTER_LONG_LETTER,
  greetingTemplate: 'Dear {penfriend},',
  tips: {
    plan: ['the 14 days are over', "the letter you're curious about", 'staying in touch'],
    phrases: [
      'I can hardly believe…',
      "I'm most curious about…, because…",
      "Why don't we…?",
    ],
    watchOut: "you haven't read their letters yet — write about curiosity, not content.",
  },
};

const POOL_TOPICS: readonly ServerTopicDefinition[] = [
  // ── LETTER (Short · 10 min · 80 words) ─────────────────────────
  {
    id: '01',
    title: 'A song on the radio',
    kind: 'letter',
    level: 'short',
    heading: 'WRITING TASK 1',
    tag: 'partner',
    situation:
      "A radio station's Christmas show lets listeners dedicate songs. Write to the station dedicating a song to your penfriend.",
    bullets: ['which song you have chosen', 'why it reminds you of your penfriend'],
    footer: FOOTER_SHORT_LETTER,
    greetingTemplate: 'Dear Sir or Madam,',
    tips: {
      plan: ['purpose', 'the song', 'why it reminds you of them'],
      phrases: [
        'I would like to dedicate… to…',
        'It always reminds me of…',
        'Yours faithfully,',
      ],
      watchOut: 'semi-formal — no slang.',
    },
  },
  {
    id: '02',
    title: 'A sweater for someone',
    kind: 'letter',
    level: 'short',
    heading: 'WRITING TASK 1',
    tag: 'partner',
    situation:
      'A designer is making a Christmas sweater for your penfriend. Write to the designer.',
    bullets: [
      'the colours you would like',
      "one picture or detail that matches your penfriend's personality",
    ],
    footer: FOOTER_SHORT_LETTER,
    greetingTemplate: 'Dear Designer,',
    tips: {
      plan: ['purpose', 'colours', 'the special detail + why'],
      phrases: [
        'Could you possibly…?',
        'Since they are rather…, … would suit them.',
        "One small touch I'd love is…",
      ],
      watchOut: 'link each choice to a personality trait.',
    },
  },
  {
    id: '03',
    title: "Notes for Santa's elves",
    kind: 'letter',
    level: 'short',
    heading: 'WRITING TASK 1',
    tag: 'partner',
    situation:
      'The elves have never met your penfriend. Write to help them choose a gift.',
    bullets: ['what your penfriend enjoys', 'one gift that would make them smile'],
    footer: FOOTER_SHORT_LETTER,
    greetingTemplate: 'Dear Elves,',
    tips: {
      plan: ["why you're writing", 'what they enjoy', 'your gift idea + why'],
      phrases: [
        'From what I know, they love…',
        "If I were you, I'd choose…",
        'It would make them smile because…',
      ],
      watchOut: "use things they've actually told you.",
    },
  },
  {
    id: '04',
    title: 'Feedback for the programme',
    kind: 'letter',
    level: 'short',
    heading: 'WRITING TASK 1',
    tag: 'partner',
    situation:
      'The programme coordinator wants feedback about your penfriend match. Write to the coordinator.',
    bullets: [
      'something about your penfriend that surprised you',
      "one thing you'd like to learn from them",
    ],
    footer: FOOTER_SHORT_LETTER,
    greetingTemplate: 'Dear Programme Coordinator,',
    tips: {
      plan: ['purpose', 'the surprise', "what you'd like to learn"],
      phrases: [
        'What surprised me most was…',
        "I'd really like to learn…",
        'Thank you for…',
      ],
      watchOut: 'one specific example beats three general ones.',
    },
  },
  {
    id: '05',
    title: 'Three words for you',
    kind: 'letter',
    level: 'short',
    heading: 'WRITING TASK 1',
    tag: 'partner',
    situation: 'Teach your penfriend three words from your language.',
    bullets: [
      'the three words and what they mean',
      'which one suits your penfriend best, and why',
    ],
    footer: FOOTER_SHORT_LETTER,
    greetingTemplate: 'Dear {penfriend},',
    tips: {
      plan: ['intro', 'the three words', 'the one that suits them'],
      phrases: [
        'It literally means…',
        'People say it when…',
        'The one that suits you best is…',
      ],
      watchOut: 'choose fun, easy words.',
    },
  },
  {
    id: '06',
    title: 'Penfriend as a superhero',
    kind: 'letter',
    level: 'short',
    heading: 'WRITING TASK 1',
    tag: 'partner',
    situation:
      'A comic artist is drawing your penfriend as a superhero. Write to the artist.',
    bullets: ['their superpower', 'one funny weakness'],
    footer: FOOTER_SHORT_LETTER,
    greetingTemplate: 'Dear Artist,',
    tips: {
      plan: ['purpose', 'superpower (from a real quality)', 'funny weakness'],
      phrases: [
        'Their superpower would be…, since…',
        'They should wear…',
        'Their only weakness is…',
      ],
      watchOut: 'keep the weakness gentle.',
    },
  },
  {
    id: '07',
    title: 'Dear me, 10 years ago',
    kind: 'letter',
    level: 'short',
    heading: 'WRITING TASK 1',
    tag: 'self',
    situation: 'Write a letter to yourself ten years ago.',
    bullets: ['something you worried about that turned out fine', 'one piece of advice'],
    footer: FOOTER_SHORT_LETTER,
    greetingTemplate: 'Dear younger me,',
    tips: {
      plan: ["who's writing", 'the worry that turned out fine', 'your advice'],
      phrases: [
        "Don't worry about…",
        'It turned out that…',
        'If I could tell you one thing, …',
      ],
      watchOut: 'use the present perfect — I have learned…',
    },
  },
  {
    id: '08',
    title: 'Dear me, next Christmas',
    kind: 'letter',
    level: 'short',
    heading: 'WRITING TASK 1',
    tag: 'self',
    situation: 'Write a letter to yourself, to be opened next Christmas.',
    bullets: [
      'one habit you hope you will keep',
      'something you hope you will have tried',
    ],
    footer: FOOTER_SHORT_LETTER,
    greetingTemplate: 'Dear me,',
    tips: {
      plan: ["why you're writing", 'habit to keep', 'something new to try'],
      phrases: [
        "I hope you're still…",
        'By then, I hope you will have…',
        'Have you finally…?',
      ],
      watchOut: 'future perfect — will have tried.',
    },
  },
  {
    id: '09',
    title: 'A winter snack you must try',
    kind: 'letter',
    level: 'short',
    heading: 'WRITING TASK 1',
    tag: 'fun',
    situation: 'A friend is visiting your city this winter. Recommend a winter snack.',
    bullets: ['what it is and what it tastes like', 'where to find the best one'],
    footer: FOOTER_SHORT_LETTER,
    greetingTemplate: 'Dear Friend,',
    tips: {
      plan: ['excited about the visit', 'the snack + taste', 'where to get it'],
      phrases: [
        "It's crispy on the outside and…",
        'The best place is…',
        "You can't leave without…",
      ],
      watchOut: 'use 2–3 taste adjectives.',
    },
  },
  {
    id: '10',
    title: 'Dear alarm clock… (complaint)',
    kind: 'letter',
    level: 'short',
    heading: 'WRITING TASK 1',
    tag: 'fun',
    situation: 'Write a complaint letter to your alarm clock.',
    bullets: ['what it has been doing', 'what you expect from now on'],
    footer: FOOTER_SHORT_LETTER,
    greetingTemplate: 'Dear Alarm Clock,',
    tips: {
      plan: ["I'm writing to complain", 'what it did', 'your demands'],
      phrases: [
        'I am writing to complain about…',
        'As a result, …',
        'I would appreciate it if you could…',
      ],
      watchOut: "formal words for a silly topic — that's the joke.",
    },
  },
  {
    id: '11',
    title: 'Thank you, little object',
    kind: 'letter',
    level: 'short',
    heading: 'WRITING TASK 1',
    tag: 'fun',
    situation: 'Write a letter to an object you use every day to thank it.',
    bullets: ['what it is', 'a time it really helped you'],
    footer: FOOTER_SHORT_LETTER,
    greetingTemplate: 'Dear [object],',
    greetingEditable: true,
    tips: {
      plan: ['thank-you', 'the object', 'the moment it helped'],
      phrases: [
        "I've been meaning to thank you for…",
        "I'll never forget when…",
        'From now on, I promise…',
      ],
      watchOut: 'past simple + past continuous for the story.',
    },
  },
  {
    id: '12',
    title: "You're invited!",
    kind: 'letter',
    level: 'short',
    heading: 'WRITING TASK 1',
    tag: 'fun',
    situation: "You're hosting an imaginary Christmas party. Invite your penfriend.",
    bullets: ['where and when it is', 'what they must bring'],
    footer: FOOTER_SHORT_LETTER,
    greetingTemplate: 'Dear {penfriend},',
    tips: {
      plan: ['the invitation', 'place + time', 'what to bring'],
      phrases: [
        "I'd love you to come to…",
        "It's going to be at…",
        "Don't forget to bring…",
      ],
      watchOut: 'future forms — going to / will.',
    },
  },

  // ── CHART (Short · 10 min · 80 words) ──────────────────────────
  {
    id: '13',
    title: 'My year in a line',
    kind: 'line',
    level: 'short',
    heading: 'WRITING TASK 1',
    tag: 'self',
    situation: 'The line graph below shows your happiness level (0–10) in Mar, Jun, Sep, and Dec 2026.',
    instruction: 'Summarise the main features and make one or two comparisons.',
    bullets: [],
    footer: FOOTER_CHART,
    chartTemplate: {
      kind: 'line',
      note: 'Fill in your own data first (4 points — under 1 min)',
      categories: ['Mar', 'Jun', 'Sep', 'Dec'],
      units: 'Happiness (0–10)',
      itemCount: 4,
    },
    tips: {
      plan: ['paraphrase', 'overview (trend + highest)', 'details'],
      phrases: ['rose to', 'dipped to', 'peaked in'],
      watchOut: 'data only — no reasons.',
    },
  },
  {
    id: '14',
    title: 'Where my time went',
    kind: 'pie',
    level: 'short',
    heading: 'WRITING TASK 1',
    tag: 'self',
    situation:
      'The pie chart below shows how you spent your free time this year: sleeping in, studying, scrolling, and other (100%).',
    instruction: 'Summarise the main features and make one or two comparisons.',
    bullets: [],
    footer: FOOTER_CHART,
    chartTemplate: {
      kind: 'pie',
      note: 'Fill in your own data first (4 slices, total 100%)',
      categories: ['Sleeping in', 'Studying', 'Scrolling', 'Other'],
      units: '%',
      itemCount: 4,
    },
    tips: {
      plan: ['paraphrase', 'overview (biggest/smallest)', 'details'],
      phrases: ['accounted for', 'about a quarter', 'twice as much as'],
      watchOut: 'write the overview before the numbers.',
    },
  },
  {
    id: '15',
    title: 'Me in 2016 vs 2026',
    kind: 'table',
    level: 'short',
    heading: 'WRITING TASK 1',
    tag: 'self',
    situation:
      'The table below compares three parts of your life in 2016 and 2026 (favourite food, dream job, and bedtime).',
    instruction: 'Summarise the main features and make one or two comparisons.',
    bullets: [],
    footer: FOOTER_CHART,
    chartTemplate: {
      kind: 'table',
      note: 'Fill in your own data first (3 rows × 2 columns)',
      rows: ['Favourite food', 'Dream job', 'Bedtime'],
      columns: ['2016', '2026'],
      itemCount: 3,
    },
    tips: {
      plan: ['paraphrase', 'overview (what changed most)', 'details'],
      phrases: ['had changed to', 'remained the same', 'whereas'],
      watchOut: "compare, don't list.",
    },
  },
  {
    id: '16',
    title: 'My room, then and now',
    kind: 'maps',
    level: 'short',
    heading: 'WRITING TASK 1',
    tag: 'self',
    situation:
      'The two room plans below show your room then and now, with 4 key items (bed, desk, window, plus one more).',
    instruction: 'Summarise the main features and make one or two comparisons.',
    bullets: [],
    footer: FOOTER_CHART,
    chartTemplate: {
      kind: 'maps',
      note: 'Fill in your own data first (place 4 items: bed, desk, window, + one)',
      categories: ['Bed', 'Desk', 'Window', '+ One item'],
      itemCount: 4,
    },
    tips: {
      plan: ['paraphrase', 'overview (biggest change)', 'what moved / was added'],
      phrases: ['was moved to', 'has been added', 'next to'],
      watchOut: 'passive voice.',
    },
  },
  {
    id: '17',
    title: 'Your country, my country',
    kind: 'table',
    level: 'short',
    heading: 'WRITING TASK 1',
    tag: 'partner',
    situation:
      "The table below compares your country and your penfriend's country on New Year food, a common greeting, and winter weather.",
    instruction: 'Summarise the main features and make one or two comparisons.',
    bullets: [],
    footer: FOOTER_CHART,
    chartTemplate: {
      kind: 'table',
      note: 'Fill in your own data first (3 rows × 2 columns)',
      rows: ['New Year food', 'Common greeting', 'Winter weather'],
      columns: ['Your country', "Penfriend's country"],
      itemCount: 3,
    },
    tips: {
      plan: ['paraphrase', 'overview (main similarity + difference)', 'details'],
      phrases: ['similarly', 'by contrast', 'while in…'],
      watchOut: 'compare in each sentence.',
    },
  },
  {
    id: '18',
    title: 'Packing for your city',
    kind: 'pie',
    level: 'short',
    heading: 'WRITING TASK 1',
    tag: 'partner',
    situation:
      "The pie chart below shows how you would divide your suitcase space for a 3-day trip to your penfriend's city (4 slices you name, 100%).",
    instruction: 'Summarise the main features and make one or two comparisons.',
    bullets: [],
    footer: FOOTER_CHART,
    chartTemplate: {
      kind: 'pie',
      note: 'Fill in your own data first (4 slices you name, total 100%)',
      categories: ['Slice 1', 'Slice 2', 'Slice 3', 'Slice 4'],
      units: '%',
      itemCount: 4,
    },
    tips: {
      plan: ['paraphrase', 'overview (largest share)', 'details'],
      phrases: ['took up', 'just under half', 'the rest'],
      watchOut: "describe, don't explain.",
    },
  },
  {
    id: '19',
    title: 'The perfect bowl of noodles',
    kind: 'process',
    level: 'short',
    heading: 'WRITING TASK 1',
    tag: 'fun',
    situation:
      'The process diagram below shows how to make the perfect bowl of instant noodles (or cup of milk tea) in 4 steps.',
    instruction: 'Summarise the main features and make one or two comparisons.',
    bullets: [],
    footer: FOOTER_CHART,
    chartTemplate: {
      kind: 'process',
      note: 'Fill in your own data first (4 steps)',
      categories: ['Step 1', 'Step 2', 'Step 3', 'Step 4'],
      itemCount: 4,
    },
    tips: {
      plan: ['paraphrase', 'overview (4 stages)', 'the steps'],
      phrases: ['First', 'Next', 'is poured', 'Finally'],
      watchOut: 'passive voice, no "you".',
    },
  },

  // ── TASK 2 (Long · 15 min · 120 words, 3 short paragraphs) ────
  {
    id: '20',
    title: 'Comfort zone',
    kind: 'task2',
    level: 'long',
    heading: 'WRITING TASK 2',
    tag: 'self',
    situation:
      'We grow more when we leave our comfort zone than when we keep a routine. Do you agree or disagree?',
    bullets: [],
    footer: FOOTER_TASK2,
    tips: {
      plan: TASK2_PLAN,
      phrases: ['I believe…', 'For example, when I…', 'Overall, …'],
      watchOut: 'state your opinion in the first sentence.',
    },
  },
  {
    id: '21',
    title: 'Friends through letters',
    kind: 'task2',
    level: 'long',
    heading: 'WRITING TASK 2',
    tag: 'partner',
    situation:
      'Friendships made through letters or online can be as strong as face-to-face ones. Do you agree or disagree?',
    bullets: [],
    footer: FOOTER_TASK2,
    tips: {
      plan: TASK2_PLAN,
      phrases: ['In my view, …', 'One reason is that…', 'Therefore, …'],
      watchOut: 'one clear position.',
    },
  },
  {
    id: '22',
    title: 'Handwritten letters',
    kind: 'task2',
    level: 'long',
    heading: 'WRITING TASK 2',
    tag: 'fun',
    situation:
      'Handwritten letters may soon disappear. Is this a positive or negative change?',
    bullets: [],
    footer: FOOTER_TASK2,
    tips: {
      plan: TASK2_PLAN,
      phrases: ['This is largely negative because…', 'For instance, …', 'To sum up, …'],
      watchOut: 'answer "positive or negative" directly.',
    },
  },
  {
    id: '23',
    title: 'Cats or dogs?',
    kind: 'task2',
    level: 'long',
    heading: 'WRITING TASK 2',
    tag: 'fun',
    situation: 'Cats make better pets than dogs. Do you agree or disagree?',
    bullets: [],
    footer: FOOTER_TASK2,
    tips: {
      plan: TASK2_PLAN,
      phrases: ['independent', 'loyal', 'low-maintenance'],
      watchOut: 'fun topic, formal style — no contractions.',
    },
  },
  {
    id: '24',
    title: 'Phones at bedtime',
    kind: 'task2',
    level: 'long',
    heading: 'WRITING TASK 2',
    tag: 'fun',
    situation:
      'Why do people use their phones late at night, and what is one solution?',
    bullets: [],
    footer: FOOTER_TASK2,
    tips: {
      plan: TASK2_PLAN,
      phrases: ['The main reason is…', 'One solution would be…'],
      watchOut: 'answer both parts — one cause, one solution.',
    },
  },

  // ── DIARY (Short · 10 min · 80 words) ──────────────────────────
  {
    id: '25',
    title: 'A small win',
    kind: 'diary',
    level: 'short',
    heading: 'DIARY ENTRY',
    tag: 'self',
    situation: 'Write a short diary entry about a small win from your day.',
    bullets: ['what the win was', 'why it mattered to you'],
    footer: FOOTER_DIARY,
    greetingTemplate: 'Dear Diary, {date}',
    greetingEditable: true,
    tips: {
      plan: DIARY_PLAN,
      phrases: ['It might sound silly, but…', 'For the first time, I…'],
      watchOut: 'keep it personal and specific.',
    },
  },
  {
    id: '26',
    title: "A day I'd replay",
    kind: 'diary',
    level: 'short',
    heading: 'DIARY ENTRY',
    tag: 'self',
    situation: "Write a diary entry about a day you would love to replay.",
    bullets: ["the day you'd live again", 'the best moment'],
    footer: FOOTER_DIARY,
    greetingTemplate: 'Dear Diary, {date}',
    greetingEditable: true,
    tips: {
      plan: DIARY_PLAN,
      phrases: ['If I could relive one day, …', 'The highlight was…'],
      watchOut: 'use second conditional — If I could…',
    },
  },
  {
    id: '27',
    title: "A day I wish you'd seen",
    kind: 'diary',
    level: 'short',
    heading: 'DIARY ENTRY',
    tag: 'partner',
    situation:
      'Write a diary entry about a day you wish your penfriend could have seen.',
    bullets: [
      'what happened that day',
      'which part your penfriend would have enjoyed most',
    ],
    footer: FOOTER_DIARY,
    greetingTemplate: 'Dear Diary, {date}',
    greetingEditable: true,
    tips: {
      plan: DIARY_PLAN,
      phrases: [
        'My penfriend would have loved…',
        "I'd have had to explain…",
      ],
      watchOut: 'use would have + past participle.',
    },
  },
  {
    id: '28',
    title: 'Today, by my pet or plant',
    kind: 'diary',
    level: 'short',
    heading: 'DIARY ENTRY',
    tag: 'fun',
    situation: "Write today's diary as a pet, plant or object in your room.",
    bullets: ['what it saw you do today', 'what it hopes for tomorrow'],
    footer: FOOTER_DIARY,
    greetingTemplate: 'Dear Diary, {date}',
    greetingEditable: true,
    tips: {
      plan: DIARY_PLAN,
      phrases: [
        'My human woke up at…',
        'Honestly, I wish…',
        'Tomorrow, I hope…',
      ],
      watchOut: 'stay in character from first line to last.',
    },
  },
];

function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  const nextRand = () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Deterministic balanced 14-day schedule for a room:
 * - Day 1: D1 (Hello, penfriend — Long, 120w, 15m, Spot the lie)
 * - Days 2–13: Balanced mix of 5 letters, 3 charts, 2 Task 2 essays, 2 diaries
 *   arranged in a pleasant rhythm so charts and Task 2 essays are well spaced.
 * - Day 14: D14 (Looking back — Long, 120w, 15m)
 */
function buildRoomSchedule(roomId: string): ServerTopicDefinition[] {
  const letters = seededShuffle(
    POOL_TOPICS.filter((t) => t.kind === 'letter'),
    `${roomId}:letters`
  );
  const charts = seededShuffle(
    POOL_TOPICS.filter((t) =>
      t.kind === 'line' ||
      t.kind === 'pie' ||
      t.kind === 'table' ||
      t.kind === 'maps' ||
      t.kind === 'process'
    ),
    `${roomId}:charts`
  );
  const task2s = seededShuffle(
    POOL_TOPICS.filter((t) => t.kind === 'task2'),
    `${roomId}:task2`
  );
  const diaries = seededShuffle(
    POOL_TOPICS.filter((t) => t.kind === 'diary'),
    `${roomId}:diary`
  );

  // Days 2..13 rhythm:
  // D2: chart, D3: letter, D4: diary, D5: letter, D6: task2, D7: chart,
  // D8: letter, D9: diary, D10: letter, D11: chart, D12: task2, D13: letter
  const middle: ServerTopicDefinition[] = [
    charts[0],
    letters[0],
    diaries[0],
    letters[1],
    task2s[0],
    charts[1],
    letters[2],
    diaries[1],
    letters[3],
    charts[2],
    task2s[1],
    letters[4],
  ];

  return [FIXED_DAY_1, ...middle, FIXED_DAY_14];
}

function hydrateTopic(
  topic: ServerTopicDefinition,
  dayIndex: number,
  penfriendName?: string | null,
  startAtIso = DEFAULT_START_AT,
  totalDays = 14
): ClientPrompt {
  const dateLabel = getDayDateLabel(dayIndex, startAtIso);
  const friendLabel = penfriendName?.trim() || 'Penfriend';
  const greeting = topic.greetingTemplate
    ? topic.greetingTemplate
        .replace('{penfriend}', friendLabel)
        .replace('{date}', dateLabel)
    : null;
  const photoBoothMode = getPhotoBoothModeForDay(dayIndex, totalDays);

  const isLong = topic.level === 'long';
  return {
    id: topic.id,
    dayIndex,
    dateLabel,
    title: topic.title,
    kind: topic.kind,
    level: topic.level,
    heading: topic.heading,
    timeMinutes: isLong ? LONG_TIMER_MINUTES : SHORT_TIMER_MINUTES,
    minWords: isLong ? LONG_MIN_WORDS : SHORT_MIN_WORDS,
    situation: topic.situation,
    instruction: topic.instruction ?? null,
    bullets: topic.bullets,
    footer: topic.footer,
    greeting,
    greetingEditable: Boolean(topic.greetingEditable),
    hasLieMiniGame: Boolean(topic.hasLieMiniGame),
    requiresReadingQuiz: dayIndex >= 2 && photoBoothMode !== 'duo',
    photoBoothMode,
    chartTemplate: topic.chartTemplate ?? null,
    tips: topic.tips,
  };
}

const POOL_BY_ID = new Map<string, ServerTopicDefinition>(POOL_TOPICS.map((t) => [t.id, t]));

export function getTopicFormat(kind: PromptKind): TopicFormat {
  if (kind === 'letter') return 'letter';
  if (kind === 'task2') return 'task2';
  if (kind === 'diary') return 'diary';
  return 'chart';
}

export function isValidPoolTopicId(id: string): boolean {
  return POOL_BY_ID.has(id);
}

/**
 * Returns ONLY the 28 pool teasers + format + length level for the Topic Draft UI.
 * Strictly strips `tag` (partner/self/fun) and all full task details (situation, bullets,
 * greeting, chartTemplate, tips) so nothing leaks before a day opens!
 */
export function getDraftPoolForClient(): ClientDraftTopic[] {
  return POOL_TOPICS.map((t) => ({
    id: t.id,
    teaser: t.title,
    format: getTopicFormat(t.kind),
    level: t.level,
  }));
}

/**
 * Builds the 12-day schedule for Days 2–13 once BOTH members submit their Topic Draft picks:
 * 1. Mutual picks (chosen by both members) go in first.
 * 2. Remaining picks alternate fairly between Member A and Member B.
 * 3. Any remaining slots up to 12 are filled from the unused pool prioritizing format & hidden-tag balance.
 * 4. Orders the 12 topics so charts / Task 2 essays / diaries are spaced out nicely.
 */
export function buildDraftedSchedule(
  roomId: string,
  picksA: readonly string[],
  picksB: readonly string[],
  middleCount = 12
): string[] {
  const targetCount = Math.max(0, Math.min(12, Math.round(middleCount)));
  if (targetCount === 0) return [];
  const validA = Array.from(new Set(picksA.filter((id) => POOL_BY_ID.has(id))));
  const validB = Array.from(new Set(picksB.filter((id) => POOL_BY_ID.has(id))));
  const setA = new Set(validA);
  const setB = new Set(validB);

  const mutual = seededShuffle(
    validA.filter((id) => setB.has(id)),
    `${roomId}:draft-mutual`
  );
  const onlyA = seededShuffle(
    validA.filter((id) => !setB.has(id)),
    `${roomId}:draft-a`
  );
  const onlyB = seededShuffle(
    validB.filter((id) => !setA.has(id)),
    `${roomId}:draft-b`
  );

  const selected: string[] = [];
  const chosenSet = new Set<string>();
  const addId = (id: string) => {
    if (selected.length >= targetCount || chosenSet.has(id) || !POOL_BY_ID.has(id)) return;
    chosenSet.add(id);
    selected.push(id);
  };

  for (const id of mutual) addId(id);

  // Alternate fairly between A's and B's solo picks
  const maxSolo = Math.max(onlyA.length, onlyB.length);
  for (let i = 0; i < maxSolo && selected.length < targetCount; i++) {
    if (i < onlyA.length) addId(onlyA[i]);
    if (i < onlyB.length) addId(onlyB[i]);
  }

  // If fewer than targetCount unique picks combined (e.g. high overlap), fill from unused pool
  if (selected.length < targetCount) {
    const remaining = seededShuffle(
      POOL_TOPICS.filter((t) => !chosenSet.has(t.id)),
      `${roomId}:draft-fill`
    );
    // Prefer underrepresented formats & hidden tags
    while (selected.length < targetCount && remaining.length > 0) {
      const formatCounts = new Map<TopicFormat, number>();
      const tagCounts = new Map<TopicTag, number>();
      for (const id of selected) {
        const t = POOL_BY_ID.get(id)!;
        const fmt = getTopicFormat(t.kind);
        formatCounts.set(fmt, (formatCounts.get(fmt) || 0) + 1);
        tagCounts.set(t.tag, (tagCounts.get(t.tag) || 0) + 1);
      }
      remaining.sort((x, y) => {
        const fx = formatCounts.get(getTopicFormat(x.kind)) || 0;
        const fy = formatCounts.get(getTopicFormat(y.kind)) || 0;
        if (fx !== fy) return fx - fy;
        const tx = tagCounts.get(x.tag) || 0;
        const ty = tagCounts.get(y.tag) || 0;
        return tx - ty;
      });
      const next = remaining.shift()!;
      addId(next.id);
    }
  }

  // Interleave the 12 selected topics so consecutive days avoid repeating the same non-letter format
  const shuffledSelected = seededShuffle(selected, `${roomId}:draft-order`);
  const ordered: string[] = [];
  const pool = [...shuffledSelected];
  while (pool.length > 0) {
    const prevFmt = ordered.length > 0 ? getTopicFormat(POOL_BY_ID.get(ordered[ordered.length - 1])!.kind) : null;
    const prevLong = ordered.length > 0 ? POOL_BY_ID.get(ordered[ordered.length - 1])!.level === 'long' : false;
    let pickIdx = pool.findIndex((id) => {
      const t = POOL_BY_ID.get(id)!;
      const fmt = getTopicFormat(t.kind);
      return fmt !== prevFmt && !(prevLong && t.level === 'long');
    });
    if (pickIdx === -1) {
      pickIdx = pool.findIndex((id) => getTopicFormat(POOL_BY_ID.get(id)!.kind) !== prevFmt);
    }
    if (pickIdx === -1) pickIdx = 0;
    ordered.push(pool.splice(pickIdx, 1)[0]);
  }

  return ordered;
}

/**
 * Returns the prompt ONLY if dayIndex is already open at server `now`.
 * Future days strictly return null so future prompts never leave the server.
 * Note: server-only `tag` is intentionally stripped in `hydrateTopic`.
 */
export function getOpenPromptForDay(
  dayIndex: number,
  now: Date,
  penfriendName?: string | null,
  startAtIso = DEFAULT_START_AT,
  roomId = 'night-post-default',
  topicSchedule?: string[] | null,
  totalDays = 14
): ClientPrompt | null {
  const days = Math.max(1, Math.min(14, Math.round(totalDays || 14)));
  if (dayIndex < 1 || dayIndex > days) return null;
  if (!isDayOpen(dayIndex, now, startAtIso, days)) {
    return null;
  }

  // Final day of ANY preset (Day 14 for 14d, Day 10 for 10d, ..., Day 1 for 1d) is the Duo Photo Booth Finale!
  if (dayIndex === days) {
    return hydrateTopic(FIXED_DAY_14, dayIndex, penfriendName, startAtIso, days);
  }
  if (dayIndex === 1) {
    return hydrateTopic(FIXED_DAY_1, 1, penfriendName, startAtIso, days);
  }

  const middleCount = Math.max(0, days - 2);
  // Middle days 2..(days-1): use the room's drafted topic_schedule if present
  if (Array.isArray(topicSchedule) && topicSchedule.length === middleCount && middleCount > 0) {
    const id = topicSchedule[dayIndex - 2];
    const drafted = id ? POOL_BY_ID.get(id) : undefined;
    if (drafted) {
      return hydrateTopic(drafted, dayIndex, penfriendName, startAtIso, days);
    }
  }

  const schedule = buildRoomSchedule(roomId);
  const topic = schedule[dayIndex - 1];
  if (!topic) return null;
  return hydrateTopic(topic, dayIndex, penfriendName, startAtIso, days);
}

/**
 * Returns ONLY the date label (safe public calendar metadata) for any day 1–14.
 */
export function getDayDateLabel(dayIndex: number, startAtIso = DEFAULT_START_AT): string {
  return formatDayDateFromStart(dayIndex, startAtIso);
}
