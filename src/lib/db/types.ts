import type {
  LetterRecord,
  MemberRecord,
  PickRecord,
  ReportRecord,
  RoomRecord,
  StringColor,
} from '../types';

export interface CreateRoomInput {
  code: string;
  start_at: string;
  unlock_at: string;
}

export interface CreateMemberInput {
  room_id: string;
  display_name: string;
  pin_hash: string;
  string_color: StringColor;
}

export interface UpsertDraftInput {
  room_id: string;
  author_id: string;
  day_index: number;
  greeting: string;
  body: string;
  word_count: number;
  checklist: [boolean, boolean, boolean];
  lie_index: number | null;
  lie_facts: string[] | null;
  quiz_question?: string | null;
  quiz_options?: [string, string, string, string] | null;
  quiz_correct?: number | null;
  quiz_evidence_start?: number | null;
  quiz_evidence_end?: number | null;
  updated_at: string;
}

export interface SealLetterInput extends UpsertDraftInput {
  stamp_path: string;
  thumb_path: string;
  secret_hash: string;
  secret_plain: string;
  secret_len: number;
  hint_first: string;
  sealed_at: string;
}

export interface CreatePickInput {
  room_id: string;
  reader_id: string;
  letter_id: string;
  pick_date: string;
  created_at: string;
}

export interface CreateReportInput {
  letter_id: string;
  reader_id: string;
  ta: number;
  cc: number;
  lr: number;
  gra: number;
  overall: number;
  favourite_start: number;
  favourite_end: number;
  corrections: ReportRecord['corrections'];
  comment: string;
  sticker: ReportRecord['sticker'];
  created_at: string;
}

export interface NightPostStore {
  // Rooms
  createRoom(input: CreateRoomInput): Promise<RoomRecord>;
  getRoomById(id: string): Promise<RoomRecord | null>;
  getRoomByCode(code: string): Promise<RoomRecord | null>;
  setRoomTopicSchedule(roomId: string, schedule: string[]): Promise<RoomRecord>;

  // Members
  createMember(input: CreateMemberInput): Promise<MemberRecord>;
  getMemberById(id: string): Promise<MemberRecord | null>;
  listMembersByRoom(roomId: string): Promise<MemberRecord[]>;
  setMemberTopicPicks(memberId: string, picks: string[], pickedAt: string): Promise<MemberRecord>;

  // Letters
  getLetterById(id: string): Promise<LetterRecord | null>;
  getLetterByAuthorDay(roomId: string, authorId: string, dayIndex: number): Promise<LetterRecord | null>;
  listLettersByRoom(roomId: string): Promise<LetterRecord[]>;
  upsertDraft(input: UpsertDraftInput): Promise<LetterRecord>;
  sealLetter(input: SealLetterInput): Promise<LetterRecord>;
  updateLetterPlacement(letterId: string, treeF: number, treeAngle: number): Promise<LetterRecord>;

  // Picks
  getPickById(id: string): Promise<PickRecord | null>;
  getPickByReaderDate(readerId: string, pickDate: string): Promise<PickRecord | null>;
  getPickByReaderLetter(readerId: string, letterId: string): Promise<PickRecord | null>;
  getPickByLetter(letterId: string): Promise<PickRecord | null>;
  listPicksByRoom(roomId: string): Promise<PickRecord[]>;
  listPicksByReader(readerId: string): Promise<PickRecord[]>;
  createPick(input: CreatePickInput): Promise<PickRecord>;
  incrementPickAttempts(pickId: string): Promise<PickRecord>;
  markPickSolved(pickId: string, solvedAt: string): Promise<PickRecord>;
  setPickLieGuess(pickId: string, lieGuess: number): Promise<PickRecord>;
  setPickQuizAnswer(
    pickId: string,
    choice: number,
    correct: boolean,
    answeredAt: number
  ): Promise<PickRecord>;

  // Reports
  getReportById(id: string): Promise<ReportRecord | null>;
  getReportByLetter(letterId: string): Promise<ReportRecord | null>;
  listReportsByRoom(roomId: string): Promise<ReportRecord[]>;
  createReport(input: CreateReportInput): Promise<ReportRecord>;
  setReportThanks(reportId: string, thanksText: string, thanksAt: string): Promise<ReportRecord>;

  // Anonymous aggregate stats
  getPublicStats(): Promise<{
    totalRooms: number;
    totalLetters: number;
    totalReports: number;
    totalWords: number;
  }>;
}
