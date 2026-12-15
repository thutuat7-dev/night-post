export type StringColor = 'brick_red' | 'pine_green';

export type PromptKind =
  | 'letter'
  | 'pie'
  | 'line'
  | 'table'
  | 'process'
  | 'maps'
  | 'task2'
  | 'diary';

export type LengthLevel = 'short' | 'long';

export type TopicFormat = 'letter' | 'chart' | 'task2' | 'diary';

export type PhotoBoothMode = 'none' | 'solo' | 'duo';

export type PhotoboothFilterStyle = 'bw' | 'warm' | 'vintage' | 'color';

export type PhotoboothPaperStyle = 'cream' | 'berry' | 'pine' | 'midnight';

export interface PhotoboothStickerPlacement {
  id: string;
  stickerId: string;
  /** Normalized position 0..1 relative to the full strip width/height */
  x: number;
  y: number;
  scale: number;
  rotation: number; // degrees
}

export interface PhotoboothDuoRecord {
  id: string;
  room_id: string;
  host_id: string;
  guest_id: string | null;
  filter_style: PhotoboothFilterStyle;
  paper_style: PhotoboothPaperStyle;
  host_frames: string[]; // 4 storage paths
  guest_frames: string[] | null; // 4 storage paths
  stickers: PhotoboothStickerPlacement[];
  final_strip_path: string | null;
  final_thumb_path: string | null;
  status: 'waiting_partner' | 'complete';
  host_completed_at: string;
  completed_at: string | null;
}

export type TopicHeading = 'WRITING TASK 1' | 'WRITING TASK 2' | 'DIARY ENTRY';

export interface ClientDraftTopic {
  id: string;
  teaser: string;
  format: TopicFormat;
  level: LengthLevel;
}

export type ReactionStickerId =
  | 'laughing_puppy'
  | 'heart_mitten'
  | 'snowflake'
  | 'hot_cocoa'
  | 'star'
  | 'wow'
  | 'sleepy_bird'
  | 'thumbs_up_mitten';

export interface ChartTemplate {
  kind: 'line' | 'pie' | 'table' | 'maps' | 'process';
  note: string;
  categories?: string[];
  columns?: string[];
  rows?: string[];
  units?: string;
  itemCount?: number;
}

export interface TopicTips {
  plan: string[];
  phrases: string[];
  watchOut: string;
}

export interface RoomRecord {
  id: string;
  code: string;
  start_at: string;
  unlock_at: string;
  topic_schedule?: string[] | null; // 12 pool topic IDs for Days 2–13
  created_at: string;
}

export interface MemberRecord {
  id: string;
  room_id: string;
  display_name: string;
  pin_hash: string;
  string_color: StringColor;
  topic_picks?: string[] | null;
  topic_picked_at?: string | null;
  created_at: string;
}

export interface LetterQuizInput {
  question: string;
  options: [string, string, string, string];
  correctIndex: number; // 0..3
  evidenceStart: number | null;
  evidenceEnd: number | null;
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
  // Reading check (Days 2-14)
  quiz_question?: string | null;
  quiz_options?: [string, string, string, string] | null;
  quiz_correct?: number | null;
  quiz_evidence_start?: number | null;
  quiz_evidence_end?: number | null;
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
  quiz_choice?: number | null; // real index 0..3
  quiz_correct?: boolean | null;
  quiz_answered_at?: number | null; // epoch ms bigint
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
  id: string;
  dayIndex: number;
  dateLabel: string;
  title: string;
  kind: PromptKind;
  level: LengthLevel;
  heading: TopicHeading;
  timeMinutes: number;
  minWords: number;
  situation: string;
  instruction?: string | null;
  bullets: string[];
  footer: string;
  greeting: string | null;
  greetingEditable: boolean;
  hasLieMiniGame: boolean;
  requiresReadingQuiz: boolean;
  photoBoothMode: PhotoBoothMode;
  chartTemplate: ChartTemplate | null;
  tips: TopicTips;
}

export interface ClientReadingQuiz {
  question: string;
  options: [string, string, string, string]; // shuffled for reader, real order for author
  answered: boolean;
  // Populated ONLY after the reader has answered!
  choice?: number; // display index chosen by reader
  chosenLetter?: 'A' | 'B' | 'C' | 'D';
  chosenText?: string;
  correct?: boolean;
  correctDisplayIndex?: number;
  evidence?: { start: number; end: number } | null;
  readerName?: string;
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
  secretLen: number | null;
  hintPattern: string | null;
  hintFirst: string | null;
  secretPlain?: string | null;
}

export interface RoomStateResponse {
  room: {
    id: string;
    code: string;
    startAt: string;
    unlockAt: string;
    totalDays: number;
    duoPhotoDay: number;
    soloPhotoDays: number[];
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
  serverNowIso: string;
  displayDate: string;
  phase: 'before_start' | 'writing' | 'opening';
  daysUntilChristmas: number;
  secondsUntilMidnight: number;
  openDayCount: number;
  todayDayIndex: number | null;
  totalSealedCount: number;
  days: DaySummary[];
  ornaments: TreeOrnament[];
  phase2: {
    canPickToday: boolean;
    blockedByDayIndex: number | null;
    blockedByLetterId?: string | null;
    activePick: ActivePickSummary | null;
    remainingUnpickedCount: number;
  };
  newReportBadges: Array<{
    letterId: string;
    dayIndex: number;
    overall: number;
    reportId: string;
  }>;
  allOpenedBothSides?: boolean;
  topicDraft?: {
    needsDraft: boolean;
    myPicked: boolean;
    partnerPicked: boolean;
    requiredCount: number;
  };
  isDevMode: boolean;
  simulatedTimeIso: string | null;
}
