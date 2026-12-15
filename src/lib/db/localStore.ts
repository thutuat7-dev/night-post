import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  LetterRecord,
  MemberRecord,
  PhotoboothDuoRecord,
  PickRecord,
  ReportRecord,
  RoomRecord,
} from '../types';
import type {
  CreateMemberInput,
  CreatePickInput,
  CreateReportInput,
  CreateRoomInput,
  NightPostStore,
  SealLetterInput,
  UpsertDraftInput,
  UpsertPhotoboothDuoInput,
} from './types';

interface LocalDbSchema {
  rooms: RoomRecord[];
  members: MemberRecord[];
  letters: LetterRecord[];
  picks: PickRecord[];
  reports: ReportRecord[];
  photobooth_duos: PhotoboothDuoRecord[];
}

function getDataDir(): string {
  if (process.env.NIGHT_POST_DATA_DIR) return process.env.NIGHT_POST_DATA_DIR;
  if (process.env.VERCEL) return path.join('/tmp', '.night-post-data');
  return path.join(process.cwd(), '.night-post-data');
}

function getDbFilePath(): string {
  return path.join(getDataDir(), 'db.json');
}

function readDb(): LocalDbSchema {
  const filePath = getDbFilePath();
  if (!fs.existsSync(filePath)) {
    return { rooms: [], members: [], letters: [], picks: [], reports: [], photobooth_duos: [] };
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LocalDbSchema>;
    return {
      rooms: parsed.rooms || [],
      members: parsed.members || [],
      letters: parsed.letters || [],
      picks: parsed.picks || [],
      reports: parsed.reports || [],
      photobooth_duos: parsed.photobooth_duos || [],
    };
  } catch {
    return { rooms: [], members: [], letters: [], picks: [], reports: [], photobooth_duos: [] };
  }
}

function writeDb(db: LocalDbSchema): void {
  const dir = getDataDir();
  fs.mkdirSync(dir, { recursive: true });
  const filePath = getDbFilePath();
  const tmpPath = `${filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

export class LocalFileStore implements NightPostStore {
  async createRoom(input: CreateRoomInput): Promise<RoomRecord> {
    const db = readDb();
    if (db.rooms.some((r) => r.code === input.code)) {
      throw new Error('Room code already exists');
    }
    const room: RoomRecord = {
      id: crypto.randomUUID(),
      code: input.code,
      start_at: input.start_at,
      unlock_at: input.unlock_at,
      created_at: new Date().toISOString(),
    };
    db.rooms.push(room);
    writeDb(db);
    return room;
  }

  async getRoomById(id: string): Promise<RoomRecord | null> {
    const db = readDb();
    return db.rooms.find((r) => r.id === id) || null;
  }

  async getRoomByCode(code: string): Promise<RoomRecord | null> {
    const db = readDb();
    const upper = code.trim().toUpperCase();
    return db.rooms.find((r) => r.code.toUpperCase() === upper) || null;
  }

  async setRoomTopicSchedule(roomId: string, schedule: string[]): Promise<RoomRecord> {
    const db = readDb();
    const idx = db.rooms.findIndex((r) => r.id === roomId);
    if (idx === -1) throw new Error('Room not found');
    db.rooms[idx] = { ...db.rooms[idx], topic_schedule: schedule };
    writeDb(db);
    return db.rooms[idx];
  }

  async createMember(input: CreateMemberInput): Promise<MemberRecord> {
    const db = readDb();
    const member: MemberRecord = {
      id: crypto.randomUUID(),
      room_id: input.room_id,
      display_name: input.display_name,
      pin_hash: input.pin_hash,
      string_color: input.string_color,
      topic_picks: null,
      topic_picked_at: null,
      created_at: new Date().toISOString(),
    };
    db.members.push(member);
    writeDb(db);
    return member;
  }

  async getMemberById(id: string): Promise<MemberRecord | null> {
    const db = readDb();
    return db.members.find((m) => m.id === id) || null;
  }

  async listMembersByRoom(roomId: string): Promise<MemberRecord[]> {
    const db = readDb();
    return db.members.filter((m) => m.room_id === roomId);
  }

  async setMemberTopicPicks(
    memberId: string,
    picks: string[],
    pickedAt: string
  ): Promise<MemberRecord> {
    const db = readDb();
    const idx = db.members.findIndex((m) => m.id === memberId);
    if (idx === -1) throw new Error('Member not found');
    db.members[idx] = {
      ...db.members[idx],
      topic_picks: picks,
      topic_picked_at: pickedAt,
    };
    writeDb(db);
    return db.members[idx];
  }

  async getLetterById(id: string): Promise<LetterRecord | null> {
    const db = readDb();
    return db.letters.find((l) => l.id === id) || null;
  }

  async getLetterByAuthorDay(
    roomId: string,
    authorId: string,
    dayIndex: number
  ): Promise<LetterRecord | null> {
    const db = readDb();
    return (
      db.letters.find(
        (l) => l.room_id === roomId && l.author_id === authorId && l.day_index === dayIndex
      ) || null
    );
  }

  async listLettersByRoom(roomId: string): Promise<LetterRecord[]> {
    const db = readDb();
    return db.letters.filter((l) => l.room_id === roomId);
  }

  async upsertDraft(input: UpsertDraftInput): Promise<LetterRecord> {
    const db = readDb();
    const existingIdx = db.letters.findIndex(
      (l) =>
        l.room_id === input.room_id &&
        l.author_id === input.author_id &&
        l.day_index === input.day_index
    );

    if (existingIdx !== -1) {
      const existing = db.letters[existingIdx];
      if (existing.status === 'sealed') {
        throw new Error('Letter is already sealed');
      }
      const updated: LetterRecord = {
        ...existing,
        greeting: input.greeting,
        body: input.body,
        word_count: input.word_count,
        checklist: input.checklist,
        lie_index: input.lie_index,
        lie_facts: input.lie_facts,
        quiz_question: input.quiz_question ?? null,
        quiz_options: input.quiz_options ?? null,
        quiz_correct: input.quiz_correct ?? null,
        quiz_evidence_start: input.quiz_evidence_start ?? null,
        quiz_evidence_end: input.quiz_evidence_end ?? null,
        updated_at: input.updated_at,
      };
      db.letters[existingIdx] = updated;
      writeDb(db);
      return updated;
    }

    const created: LetterRecord = {
      id: crypto.randomUUID(),
      room_id: input.room_id,
      author_id: input.author_id,
      day_index: input.day_index,
      greeting: input.greeting,
      body: input.body,
      word_count: input.word_count,
      checklist: input.checklist,
      stamp_path: null,
      thumb_path: null,
      secret_hash: null,
      secret_plain: null,
      secret_len: null,
      hint_first: null,
      lie_index: input.lie_index,
      lie_facts: input.lie_facts,
      quiz_question: input.quiz_question ?? null,
      quiz_options: input.quiz_options ?? null,
      quiz_correct: input.quiz_correct ?? null,
      quiz_evidence_start: input.quiz_evidence_start ?? null,
      quiz_evidence_end: input.quiz_evidence_end ?? null,
      status: 'draft',
      sealed_at: null,
      updated_at: input.updated_at,
    };
    db.letters.push(created);
    writeDb(db);
    return created;
  }

  async sealLetter(input: SealLetterInput): Promise<LetterRecord> {
    const db = readDb();
    const existingIdx = db.letters.findIndex(
      (l) =>
        l.room_id === input.room_id &&
        l.author_id === input.author_id &&
        l.day_index === input.day_index
    );

    if (existingIdx !== -1) {
      const existing = db.letters[existingIdx];
      if (existing.status === 'sealed') {
        throw new Error('Letter is already sealed');
      }
      const sealed: LetterRecord = {
        ...existing,
        greeting: input.greeting,
        body: input.body,
        word_count: input.word_count,
        checklist: input.checklist,
        stamp_path: input.stamp_path,
        thumb_path: input.thumb_path,
        secret_hash: input.secret_hash,
        secret_plain: input.secret_plain,
        secret_len: input.secret_len,
        hint_first: input.hint_first,
        lie_index: input.lie_index,
        lie_facts: input.lie_facts,
        quiz_question: input.quiz_question ?? existing.quiz_question ?? null,
        quiz_options: input.quiz_options ?? existing.quiz_options ?? null,
        quiz_correct: input.quiz_correct ?? existing.quiz_correct ?? null,
        quiz_evidence_start: input.quiz_evidence_start ?? existing.quiz_evidence_start ?? null,
        quiz_evidence_end: input.quiz_evidence_end ?? existing.quiz_evidence_end ?? null,
        status: 'sealed',
        sealed_at: input.sealed_at,
        updated_at: input.updated_at,
      };
      db.letters[existingIdx] = sealed;
      writeDb(db);
      return sealed;
    }

    const created: LetterRecord = {
      id: crypto.randomUUID(),
      room_id: input.room_id,
      author_id: input.author_id,
      day_index: input.day_index,
      greeting: input.greeting,
      body: input.body,
      word_count: input.word_count,
      checklist: input.checklist,
      stamp_path: input.stamp_path,
      thumb_path: input.thumb_path,
      secret_hash: input.secret_hash,
      secret_plain: input.secret_plain,
      secret_len: input.secret_len,
      hint_first: input.hint_first,
      lie_index: input.lie_index,
      lie_facts: input.lie_facts,
      quiz_question: input.quiz_question ?? null,
      quiz_options: input.quiz_options ?? null,
      quiz_correct: input.quiz_correct ?? null,
      quiz_evidence_start: input.quiz_evidence_start ?? null,
      quiz_evidence_end: input.quiz_evidence_end ?? null,
      status: 'sealed',
      sealed_at: input.sealed_at,
      updated_at: input.updated_at,
    };
    db.letters.push(created);
    writeDb(db);
    return created;
  }

  async updateLetterPlacement(
    letterId: string,
    treeF: number,
    treeAngle: number
  ): Promise<LetterRecord> {
    const db = readDb();
    const idx = db.letters.findIndex((l) => l.id === letterId);
    if (idx === -1) throw new Error('Letter not found');
    db.letters[idx] = {
      ...db.letters[idx],
      tree_f: treeF,
      tree_angle: treeAngle,
    };
    writeDb(db);
    return db.letters[idx];
  }

  async getPickById(id: string): Promise<PickRecord | null> {
    const db = readDb();
    return db.picks.find((p) => p.id === id) || null;
  }

  async getPickByReaderDate(readerId: string, pickDate: string): Promise<PickRecord | null> {
    const db = readDb();
    return db.picks.find((p) => p.reader_id === readerId && p.pick_date === pickDate) || null;
  }

  async getPickByReaderLetter(readerId: string, letterId: string): Promise<PickRecord | null> {
    const db = readDb();
    return db.picks.find((p) => p.reader_id === readerId && p.letter_id === letterId) || null;
  }

  async getPickByLetter(letterId: string): Promise<PickRecord | null> {
    const db = readDb();
    return db.picks.find((p) => p.letter_id === letterId) || null;
  }

  async listPicksByRoom(roomId: string): Promise<PickRecord[]> {
    const db = readDb();
    return db.picks.filter((p) => p.room_id === roomId);
  }

  async listPicksByReader(readerId: string): Promise<PickRecord[]> {
    const db = readDb();
    return db.picks
      .filter((p) => p.reader_id === readerId)
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
  }

  async createPick(input: CreatePickInput): Promise<PickRecord> {
    const db = readDb();
    if (db.picks.some((p) => p.reader_id === input.reader_id && p.pick_date === input.pick_date)) {
      throw new Error('Already picked a letter today');
    }
    if (db.picks.some((p) => p.reader_id === input.reader_id && p.letter_id === input.letter_id)) {
      throw new Error('Letter already picked');
    }
    const pick: PickRecord = {
      id: crypto.randomUUID(),
      room_id: input.room_id,
      reader_id: input.reader_id,
      letter_id: input.letter_id,
      pick_date: input.pick_date,
      solved_at: null,
      attempts: 0,
      lie_guess: null,
      created_at: input.created_at,
    };
    db.picks.push(pick);
    writeDb(db);
    return pick;
  }

  async incrementPickAttempts(pickId: string): Promise<PickRecord> {
    const db = readDb();
    const idx = db.picks.findIndex((p) => p.id === pickId);
    if (idx === -1) throw new Error('Pick not found');
    db.picks[idx] = { ...db.picks[idx], attempts: db.picks[idx].attempts + 1 };
    writeDb(db);
    return db.picks[idx];
  }

  async markPickSolved(pickId: string, solvedAt: string): Promise<PickRecord> {
    const db = readDb();
    const idx = db.picks.findIndex((p) => p.id === pickId);
    if (idx === -1) throw new Error('Pick not found');
    db.picks[idx] = { ...db.picks[idx], solved_at: solvedAt };
    writeDb(db);
    return db.picks[idx];
  }

  async setPickLieGuess(pickId: string, lieGuess: number): Promise<PickRecord> {
    const db = readDb();
    const idx = db.picks.findIndex((p) => p.id === pickId);
    if (idx === -1) throw new Error('Pick not found');
    db.picks[idx] = { ...db.picks[idx], lie_guess: lieGuess };
    writeDb(db);
    return db.picks[idx];
  }

  async setPickQuizAnswer(
    pickId: string,
    choice: number,
    correct: boolean,
    answeredAt: number
  ): Promise<PickRecord> {
    const db = readDb();
    const idx = db.picks.findIndex((p) => p.id === pickId);
    if (idx === -1) throw new Error('Pick not found');
    db.picks[idx] = {
      ...db.picks[idx],
      quiz_choice: choice,
      quiz_correct: correct,
      quiz_answered_at: answeredAt,
    };
    writeDb(db);
    return db.picks[idx];
  }

  async getReportById(id: string): Promise<ReportRecord | null> {
    const db = readDb();
    return db.reports.find((r) => r.id === id) || null;
  }

  async getReportByLetter(letterId: string): Promise<ReportRecord | null> {
    const db = readDb();
    return db.reports.find((r) => r.letter_id === letterId) || null;
  }

  async listReportsByRoom(roomId: string): Promise<ReportRecord[]> {
    const db = readDb();
    const letterIds = new Set(db.letters.filter((l) => l.room_id === roomId).map((l) => l.id));
    return db.reports.filter((r) => letterIds.has(r.letter_id));
  }

  async createReport(input: CreateReportInput): Promise<ReportRecord> {
    const db = readDb();
    if (db.reports.some((r) => r.letter_id === input.letter_id && r.reader_id === input.reader_id)) {
      throw new Error('Report already exists for this letter');
    }
    const report: ReportRecord = {
      id: crypto.randomUUID(),
      letter_id: input.letter_id,
      reader_id: input.reader_id,
      ta: input.ta,
      cc: input.cc,
      lr: input.lr,
      gra: input.gra,
      overall: input.overall,
      favourite_start: input.favourite_start,
      favourite_end: input.favourite_end,
      corrections: input.corrections,
      comment: input.comment,
      sticker: input.sticker,
      created_at: input.created_at,
      thanks_text: null,
      thanks_at: null,
    };
    db.reports.push(report);
    writeDb(db);
    return report;
  }

  async setReportThanks(
    reportId: string,
    thanksText: string,
    thanksAt: string
  ): Promise<ReportRecord> {
    const db = readDb();
    const idx = db.reports.findIndex((r) => r.id === reportId);
    if (idx === -1) throw new Error('Report not found');
    db.reports[idx] = {
      ...db.reports[idx],
      thanks_text: thanksText,
      thanks_at: thanksAt,
    };
    writeDb(db);
    return db.reports[idx];
  }

  async getPhotoboothDuoByRoom(roomId: string): Promise<PhotoboothDuoRecord | null> {
    const db = readDb();
    return db.photobooth_duos.find((p) => p.room_id === roomId) || null;
  }

  async upsertPhotoboothDuo(input: UpsertPhotoboothDuoInput): Promise<PhotoboothDuoRecord> {
    const db = readDb();
    const idx = db.photobooth_duos.findIndex((p) => p.room_id === input.room_id);
    if (idx !== -1) {
      const updated: PhotoboothDuoRecord = { ...db.photobooth_duos[idx], ...input };
      db.photobooth_duos[idx] = updated;
      writeDb(db);
      return updated;
    }
    const created: PhotoboothDuoRecord = {
      id: crypto.randomUUID(),
      ...input,
    };
    db.photobooth_duos.push(created);
    writeDb(db);
    return created;
  }

  async getPublicStats() {
    const db = readDb();
    const sealed = db.letters.filter((l) => l.status === 'sealed');
    return {
      totalRooms: db.rooms.length,
      totalLetters: sealed.length,
      totalReports: db.reports.length,
      totalWords: sealed.reduce((sum, l) => sum + (l.word_count || 0), 0),
    };
  }
}
