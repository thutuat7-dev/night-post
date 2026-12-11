import 'server-only';
import type { ClientPrompt, PromptKind } from './types';
import { isDayOpen } from './time';
import { DEFAULT_START_AT } from './config';

interface ServerTopic {
  dayIndex: number;
  dateLabel: string;
  kind: PromptKind;
  heading: string;
  situation: string;
  bullets: [string, string, string];
  greetingTemplate?: string;
  greetingEditable?: boolean;
  hasLieMiniGame?: boolean;
}

const TOPICS: readonly ServerTopic[] = [
  {
    dayIndex: 1,
    dateLabel: 'Dec 11',
    kind: 'letter',
    heading: 'Letter · Introduce yourself',
    situation:
      'You have just joined a penfriend programme and have been matched with a new penfriend.\nWrite a letter to introduce yourself. In your letter:',
    bullets: [
      'tell them who you are and what you do',
      'share three true facts and one lie about yourself (they will try to spot the lie later)',
      'describe something you have been enjoying recently',
    ],
    greetingTemplate: 'Dear {penfriend},',
    hasLieMiniGame: true,
  },
  {
    dayIndex: 2,
    dateLabel: 'Dec 12',
    kind: 'pie',
    heading: 'Pie chart · Your 24 hours today',
    situation:
      'The pie chart below shows how you spent the 24 hours of today.\nSummarise the information by selecting and reporting the main features. Your report should:',
    bullets: [
      'describe the largest section of your day',
      'point out the most surprising section',
      'compare today with your idea of a perfect day',
    ],
  },
  {
    dayIndex: 3,
    dateLabel: 'Dec 13',
    kind: 'letter',
    heading: 'Letter · A winter snack',
    situation:
      'A friend from abroad is visiting your city this winter and wants to try the local food.\nWrite a letter recommending a winter snack. In your letter:',
    bullets: [
      'say what the snack is and what it tastes like',
      'explain where to find the best one',
      'explain why they must not leave without trying it',
    ],
    greetingTemplate: 'Dear Friend,',
  },
  {
    dayIndex: 4,
    dateLabel: 'Dec 14',
    kind: 'letter',
    heading: 'Complaint letter · Alarm clock',
    situation:
      'Your alarm clock has been ruining your mornings.\nWrite a letter to your alarm clock. In your letter:',
    bullets: [
      'explain what it has done wrong',
      'describe how this has affected your mornings',
      'say what you would like it to do from now on',
    ],
    greetingTemplate: 'Dear Alarm Clock,',
  },
  {
    dayIndex: 5,
    dateLabel: 'Dec 15',
    kind: 'process',
    heading: 'Process diagram · Noodles or milk tea',
    situation:
      'The diagram below shows the process of making the perfect bowl of instant noodles (or the perfect cup of milk tea).\nSummarise the process. Your report should:',
    bullets: [
      'list the ingredients and tools needed',
      'describe each step in order',
      'reveal your secret tip',
    ],
  },
  {
    dayIndex: 6,
    dateLabel: 'Dec 16',
    kind: 'letter',
    heading: 'Letter · Radio song dedication',
    situation:
      'A local radio station is running a Christmas programme in which listeners dedicate songs to people they know.\nWrite a letter to the station dedicating a song to your penfriend. In your letter:',
    bullets: [
      'say which song you have chosen and what it is about',
      'explain why this song reminds you of your penfriend',
      'write a short message for the DJ to read on air',
    ],
    greetingTemplate: 'Dear Sir or Madam,',
  },
  {
    dayIndex: 7,
    dateLabel: 'Dec 17',
    kind: 'letter',
    heading: 'Thank-you letter · Everyday object',
    situation: 'Write a letter to an object you use every day to thank it. In your letter:',
    bullets: [
      'say what the object is and how long you have had it',
      'describe a time it saved you',
      'explain how you promise to take better care of it',
    ],
    greetingTemplate: 'Dear ___,',
    greetingEditable: true,
  },
  {
    dayIndex: 8,
    dateLabel: 'Dec 18',
    kind: 'line',
    heading: 'Line graph · Weekly energy level',
    situation:
      'The line graph below shows your energy level from Monday to Sunday this week.\nSummarise the information. Your report should:',
    bullets: [
      'describe the overall trend',
      'identify the highest point and explain why',
      'identify the biggest drop and explain why',
    ],
  },
  {
    dayIndex: 9,
    dateLabel: 'Dec 19',
    kind: 'letter',
    heading: 'Letter · Christmas sweater design',
    situation:
      'A designer is making a Christmas sweater for each guest at a winter party.\nWrite a letter to the designer about the sweater for your penfriend. In your letter:',
    bullets: [
      'describe the colour and pattern you would choose',
      'explain why this design suits your penfriend',
      'say what small detail should be added to make it special',
    ],
    greetingTemplate: 'Dear Designer,',
  },
  {
    dayIndex: 10,
    dateLabel: 'Dec 20',
    kind: 'letter',
    heading: 'Letter · Yourself ten years ago',
    situation: 'Write a letter to yourself ten years ago. In your letter:',
    bullets: [
      'tell your younger self something they would not believe about today',
      'give one piece of completely useless advice',
      'describe one thing about you that has not changed',
    ],
    greetingTemplate: 'Dear Me,',
  },
  {
    dayIndex: 11,
    dateLabel: 'Dec 21',
    kind: 'maps',
    heading: 'Maps · Ten years ago and now',
    situation:
      'The two maps below show your bedroom (or your neighbourhood) ten years ago and now.\nSummarise the changes. Your report should:',
    bullets: [
      'describe what has disappeared',
      'describe what is new',
      'say which change you like most',
    ],
  },
  {
    dayIndex: 12,
    dateLabel: 'Dec 22',
    kind: 'letter',
    heading: "Letter · To Santa's elves",
    situation:
      "Santa's elves are preparing gifts, but they have never met your penfriend.\nWrite a letter to the elves. In your letter:",
    bullets: [
      'describe your penfriend so the elves can recognise them',
      'mention something small you have noticed they like or always need',
      'suggest a gift and explain how it should be wrapped',
    ],
    greetingTemplate: 'Dear Elves,',
  },
  {
    dayIndex: 13,
    dateLabel: 'Dec 23',
    kind: 'letter',
    heading: 'Invitation · Imaginary Christmas party',
    situation:
      'You are hosting an imaginary Christmas party.\nWrite a letter inviting your penfriend. In your letter:',
    bullets: [
      'describe the theme of the party',
      'say what food and drinks you will serve',
      'explain a game everyone must play',
    ],
    greetingTemplate: 'Dear {penfriend},',
  },
  {
    dayIndex: 14,
    dateLabel: 'Dec 24',
    kind: 'letter',
    heading: 'Letter · Looking back on 14 days',
    situation:
      'The penfriend programme is coming to an end.\nWrite a letter to your penfriend looking back on the past 14 days. In your letter:',
    bullets: [
      'say which task you enjoyed writing most and why',
      'describe the best or funniest stamp you saw on the tree',
      'share your Christmas wish for them',
    ],
    greetingTemplate: 'Dear {penfriend},',
  },
];

function hydrateTopic(topic: ServerTopic, penfriendName?: string | null): ClientPrompt {
  const friendLabel = penfriendName?.trim() || 'Penfriend';
  const greeting = topic.greetingTemplate
    ? topic.greetingTemplate.replace('{penfriend}', friendLabel)
    : null;

  return {
    dayIndex: topic.dayIndex,
    dateLabel: topic.dateLabel,
    kind: topic.kind,
    heading: topic.heading,
    situation: topic.situation,
    bullets: topic.bullets,
    greeting,
    greetingEditable: Boolean(topic.greetingEditable),
    hasLieMiniGame: Boolean(topic.hasLieMiniGame),
  };
}

/**
 * Returns the prompt ONLY if dayIndex is already open at server `now`.
 * Future days strictly return null so future prompts never leave the server.
 */
export function getOpenPromptForDay(
  dayIndex: number,
  now: Date,
  penfriendName?: string | null,
  startAtIso = DEFAULT_START_AT
): ClientPrompt | null {
  if (!isDayOpen(dayIndex, now, startAtIso)) {
    return null;
  }
  const found = TOPICS.find((t) => t.dayIndex === dayIndex);
  if (!found) return null;
  return hydrateTopic(found, penfriendName);
}

/**
 * Returns ONLY the date label (safe public calendar metadata) for any day 1–14.
 */
export function getDayDateLabel(dayIndex: number): string {
  const found = TOPICS.find((t) => t.dayIndex === dayIndex);
  return found ? found.dateLabel : `Dec ${10 + dayIndex}`;
}
