export type StringColor = 'brick_red' | 'pine_green';

export type PromptKind = 'letter' | 'pie' | 'line' | 'process' | 'maps';

export type ReactionStickerId =
  | 'laughing_puppy'
  | 'heart_mitten'
  | 'snowflake'
  | 'hot_cocoa'
  | 'star'
  | 'wow'
  | 'sleepy_bird'
  | 'thumbs_up_mitten';

export interface RoomRecord {
  id: string;
  code: string;
  start_at: string;
  unlock_at: string;
  created_at: string;
}

export interface MemberRecord {
  id: string;
  room_id: string;
  display_name: string;
  pin_hash: string;
  string_color: StringColor;
  created_at: string;
}

export interface LetterQuiz {
  question: string;
  options: [string, string, string];
  answerIndex: number; // 0, 1, or 2
}

export interface LetterRecord {
  id: string;
  room_id: string;
  author_id: string;
  day_index: number;
  greeting: string;
  body: string;
  word_count: number;
  checklist: [boolean, boolean, boolean];
  stamp_path: string | null;
  thumb_path: string | null;
  secret_hash: string | null;
  secret_plain: string | null;
  secret_len: number | null;
  hint_first: string | null;
  lie_index: number | null;
  lie_facts: string[] | null;
  quiz?: LetterQuiz | null;
  tree_f?: number | null;
  tree_angle?: number | null;
  status: 'draft' | 'sealed';
  sealed_at: string | null;
  updated_at: string;
}

export interface PickRecord {
  id: string;
  room_id: string;
  reader_id: string;
  letter_id: string;
  pick_date: string; // YYYY-MM-DD in Asia/Ho_Chi_Minh
  solved_at: string | null;
  attempts: number;
  lie_guess: number | null;
  quiz_guess?: number | null;
  created_at: string;
}

export interface CorrectionItem {
  id: string;
  start: number;
  end: number;
  original: string;
  suggestion: string;
  note?: string;
}

export interface ReportRecord {
  id: string;
  letter_id: string;
  reader_id: string;
  ta: number;
  cc: number;
  lr: number;
  gra: number;
  overall: number;
  favourite_start: number;
  favourite_end: number;
  corrections: CorrectionItem[];
  comment: string;
  sticker: ReactionStickerId | null;
  created_at: string;
  thanks_text: string | null;
  thanks_at: string | null;
}

export interface ClientPrompt {
  dayIndex: number;
  dateLabel: string;
  kind: PromptKind;
  heading: string;
  situation: string;
  bullets: [string, string, string];
  greeting: string | null;
  greetingEditable: boolean;
  hasLieMiniGame: boolean;
}

export interface TreeOrnament {
  spotIndex: number;
  letterId: string;
  dayIndex: number;
  authorId: string;
  authorName: string;
  stringColor: StringColor;
  thumbUrl: string | null;
  stampUrl: string | null;
  sealedAt: string;
  statusLabel: string;
  openedDateLabel: string | null;
  overallBand: number | null;
  isSolved: boolean;
  canRead: boolean;
  treeF: number;
  treeAngle: number;
  isCustomPlaced: boolean;
}

export interface DaySummary {
  dayIndex: number;
  dateLabel: string;
  isOpen: boolean;
  isToday: boolean;
  myStatus: 'none' | 'draft' | 'sealed';
  partnerStatus: 'none' | 'sealed';
  myLetterId: string | null;
  partnerLetterId: string | null;
  myThumbUrl: string | null;
  partnerThumbUrl: string | null;
  myLetterSolvedByPartner: boolean;
  myLetterHasReport: boolean;
  myLetterNeedsThanks: boolean;
  partnerPickedByMe: boolean;
  partnerSolvedByMe: boolean;
  partnerReportedByMe: boolean;
}

export interface ActivePickSummary {
  pickId: string;
  letterId: string;
  dayIndex: number;
  pickDate: string;
  solved: boolean;
  solvedAt: string | null;
  attempts: number;
  hasReport: boolean;
  stampUrl: string | null;
  authorName: string;
  secretLen: number | null; // only populated when attempts >= 3
  hintPattern: string | null; // only populated when attempts >= 3
  hintFirst: string | null; // only populated when attempts >= 5
  secretPlain: string | null; // ONLY populated when solved === true
}

export interface RoomStateResponse {
  serverNowIso: string;
  displayDate: string;
  phase: 'before_start' | 'writing' | 'opening';
  daysUntilChristmas: number;
  openDayCount: number;
  todayDayIndex: number | null;
  secondsUntilMidnight: number;
  isDevMode: boolean;
  simulatedTimeIso: string | null;
  room: {
    id: string;
    code: string;
    startAt: string;
    unlockAt: string;
  };
  me: {
    id: string;
    displayName: string;
    stringColor: StringColor;
  };
  partner: {
    id: string;
    displayName: string;
    stringColor: StringColor;
  } | null;
  days: DaySummary[];
  ornaments: TreeOrnament[];
  totalSealedCount: number;
  phase2: {
    canPickToday: boolean;
    activePick: ActivePickSummary | null;
    blockedByDayIndex: number | null;
    blockedByLetterId: string | null;
    remainingUnpickedCount: number;
  };
  newReportBadges: Array<{
    dayIndex: number;
    letterId: string;
    reportId: string;
    overall: number;
  }>;
}
