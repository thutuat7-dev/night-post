import { createClient, type SupabaseClient } from '@supabase/supabase-js';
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

function coerceNumber(val: unknown): number {
  return typeof val === 'number' ? val : Number(val);
}

function coerceNullableNumber(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) ? n : null;
}

function normalizePick(row: Record<string, unknown>): PickRecord {
  return {
    ...(row as unknown as PickRecord),
    quiz_choice: coerceNullableNumber(row.quiz_choice),
    quiz_correct: typeof row.quiz_correct === 'boolean' ? row.quiz_correct : null,
    quiz_answered_at: coerceNullableNumber(row.quiz_answered_at),
  };
}

function normalizeReport(row: Record<string, unknown>): ReportRecord {
  return {
    ...(row as unknown as ReportRecord),
    ta: coerceNumber(row.ta),
    cc: coerceNumber(row.cc),
    lr: coerceNumber(row.lr),
    gra: coerceNumber(row.gra),
    overall: coerceNumber(row.overall),
    corrections: Array.isArray(row.corrections) ? (row.corrections as ReportRecord['corrections']) : [],
  };
}

export class SupabaseStore implements NightPostStore {
  private client: SupabaseClient;

  constructor(url: string, serviceRoleKey: string) {
    this.client = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  getClient(): SupabaseClient {
    return this.client;
  }

  async createRoom(input: CreateRoomInput): Promise<RoomRecord> {
    const { data, error } = await this.client.from('rooms').insert(input).select().single();
    if (error) throw new Error(error.message);
    return data as RoomRecord;
  }

  async getRoomById(id: string): Promise<RoomRecord | null> {
    const { data, error } = await this.client.from('rooms').select('*').eq('id', id).maybeSingle();
    if (error) throw new Error(error.message);
    return (data as RoomRecord) || null;
  }

  async getRoomByCode(code: string): Promise<RoomRecord | null> {
    const { data, error } = await this.client
      .from('rooms')
      .select('*')
      .eq('code', code.trim().toUpperCase())
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as RoomRecord) || null;
  }

  async setRoomTopicSchedule(roomId: string, schedule: string[]): Promise<RoomRecord> {
    const { data, error } = await this.client
      .from('rooms')
      .update({ topic_schedule: schedule })
      .eq('id', roomId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as RoomRecord;
  }

  async createMember(input: CreateMemberInput): Promise<MemberRecord> {
    const { data, error } = await this.client.from('members').insert(input).select().single();
    if (error) throw new Error(error.message);
    return data as MemberRecord;
  }

  async getMemberById(id: string): Promise<MemberRecord | null> {
    const { data, error } = await this.client.from('members').select('*').eq('id', id).maybeSingle();
    if (error) throw new Error(error.message);
    return (data as MemberRecord) || null;
  }

  async listMembersByRoom(roomId: string): Promise<MemberRecord[]> {
    const { data, error } = await this.client
      .from('members')
      .select('*')
      .eq('room_id', roomId)
      .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return (data as MemberRecord[]) || [];
  }

  async setMemberTopicPicks(
    memberId: string,
    picks: string[],
    pickedAt: string
  ): Promise<MemberRecord> {
    const { data, error } = await this.client
      .from('members')
      .update({ topic_picks: picks, topic_picked_at: pickedAt })
      .eq('id', memberId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as MemberRecord;
  }

  async getLetterById(id: string): Promise<LetterRecord | null> {
    const { data, error } = await this.client.from('letters').select('*').eq('id', id).maybeSingle();
    if (error) throw new Error(error.message);
    return (data as LetterRecord) || null;
  }

  async getLetterByAuthorDay(
    roomId: string,
    authorId: string,
    dayIndex: number
  ): Promise<LetterRecord | null> {
    const { data, error } = await this.client
      .from('letters')
      .select('*')
      .eq('room_id', roomId)
      .eq('author_id', authorId)
      .eq('day_index', dayIndex)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as LetterRecord) || null;
  }

  async listLettersByRoom(roomId: string): Promise<LetterRecord[]> {
    const { data, error } = await this.client
      .from('letters')
      .select('*')
      .eq('room_id', roomId)
      .order('day_index', { ascending: true });
    if (error) throw new Error(error.message);
    return (data as LetterRecord[]) || [];
  }

  async upsertDraft(input: UpsertDraftInput): Promise<LetterRecord> {
    const existing = await this.getLetterByAuthorDay(input.room_id, input.author_id, input.day_index);
    if (existing?.status === 'sealed') {
      throw new Error('Letter is already sealed');
    }
    const { data, error } = await this.client
      .from('letters')
      .upsert(
        {
          ...input,
          status: 'draft',
        },
        { onConflict: 'room_id,author_id,day_index' }
      )
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as LetterRecord;
  }

  async sealLetter(input: SealLetterInput): Promise<LetterRecord> {
    const existing = await this.getLetterByAuthorDay(input.room_id, input.author_id, input.day_index);
    if (existing?.status === 'sealed') {
      throw new Error('Letter is already sealed');
    }
    const { data, error } = await this.client
      .from('letters')
      .upsert(
        {
          ...input,
          status: 'sealed',
        },
        { onConflict: 'room_id,author_id,day_index' }
      )
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as LetterRecord;
  }

  async updateLetterPlacement(
    letterId: string,
    treeF: number,
    treeAngle: number
  ): Promise<LetterRecord> {
    const { data, error } = await this.client
      .from('letters')
      .update({ tree_f: treeF, tree_angle: treeAngle })
      .eq('id', letterId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as LetterRecord;
  }

  async getPickById(id: string): Promise<PickRecord | null> {
    const { data, error } = await this.client.from('picks').select('*').eq('id', id).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? normalizePick(data as Record<string, unknown>) : null;
  }

  async getPickByReaderDate(readerId: string, pickDate: string): Promise<PickRecord | null> {
    const { data, error } = await this.client
      .from('picks')
      .select('*')
      .eq('reader_id', readerId)
      .eq('pick_date', pickDate)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? normalizePick(data as Record<string, unknown>) : null;
  }

  async getPickByReaderLetter(readerId: string, letterId: string): Promise<PickRecord | null> {
    const { data, error } = await this.client
      .from('picks')
      .select('*')
      .eq('reader_id', readerId)
      .eq('letter_id', letterId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? normalizePick(data as Record<string, unknown>) : null;
  }

  async getPickByLetter(letterId: string): Promise<PickRecord | null> {
    const { data, error } = await this.client
      .from('picks')
      .select('*')
      .eq('letter_id', letterId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? normalizePick(data as Record<string, unknown>) : null;
  }

  async listPicksByRoom(roomId: string): Promise<PickRecord[]> {
    const { data, error } = await this.client
      .from('picks')
      .select('*')
      .eq('room_id', roomId)
      .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return (data || []).map((row) => normalizePick(row as Record<string, unknown>));
  }

  async listPicksByReader(readerId: string): Promise<PickRecord[]> {
    const { data, error } = await this.client
      .from('picks')
      .select('*')
      .eq('reader_id', readerId)
      .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return (data || []).map((row) => normalizePick(row as Record<string, unknown>));
  }

  async createPick(input: CreatePickInput): Promise<PickRecord> {
    const { data, error } = await this.client.from('picks').insert(input).select().single();
    if (error) throw new Error(error.message);
    return normalizePick(data as Record<string, unknown>);
  }

  async incrementPickAttempts(pickId: string): Promise<PickRecord> {
    const existing = await this.getPickById(pickId);
    if (!existing) throw new Error('Pick not found');
    const { data, error } = await this.client
      .from('picks')
      .update({ attempts: existing.attempts + 1 })
      .eq('id', pickId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return normalizePick(data as Record<string, unknown>);
  }

  async markPickSolved(pickId: string, solvedAt: string): Promise<PickRecord> {
    const { data, error } = await this.client
      .from('picks')
      .update({ solved_at: solvedAt })
      .eq('id', pickId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return normalizePick(data as Record<string, unknown>);
  }

  async setPickLieGuess(pickId: string, lieGuess: number): Promise<PickRecord> {
    const { data, error } = await this.client
      .from('picks')
      .update({ lie_guess: lieGuess })
      .eq('id', pickId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return normalizePick(data as Record<string, unknown>);
  }

  async setPickQuizAnswer(
    pickId: string,
    choice: number,
    correct: boolean,
    answeredAt: number
  ): Promise<PickRecord> {
    const { data, error } = await this.client
      .from('picks')
      .update({
        quiz_choice: choice,
        quiz_correct: correct,
        quiz_answered_at: answeredAt,
      })
      .eq('id', pickId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return normalizePick(data as Record<string, unknown>);
  }

  async getReportById(id: string): Promise<ReportRecord | null> {
    const { data, error } = await this.client.from('reports').select('*').eq('id', id).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? normalizeReport(data as Record<string, unknown>) : null;
  }

  async getReportByLetter(letterId: string): Promise<ReportRecord | null> {
    const { data, error } = await this.client
      .from('reports')
      .select('*')
      .eq('letter_id', letterId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? normalizeReport(data as Record<string, unknown>) : null;
  }

  async listReportsByRoom(roomId: string): Promise<ReportRecord[]> {
    const letters = await this.listLettersByRoom(roomId);
    if (letters.length === 0) return [];
    const { data, error } = await this.client
      .from('reports')
      .select('*')
      .in(
        'letter_id',
        letters.map((l) => l.id)
      );
    if (error) throw new Error(error.message);
    return (data || []).map((row) => normalizeReport(row as Record<string, unknown>));
  }

  async createReport(input: CreateReportInput): Promise<ReportRecord> {
    const { data, error } = await this.client.from('reports').insert(input).select().single();
    if (error) throw new Error(error.message);
    return normalizeReport(data as Record<string, unknown>);
  }

  async setReportThanks(
    reportId: string,
    thanksText: string,
    thanksAt: string
  ): Promise<ReportRecord> {
    const { data, error } = await this.client
      .from('reports')
      .update({ thanks_text: thanksText, thanks_at: thanksAt })
      .eq('id', reportId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return normalizeReport(data as Record<string, unknown>);
  }

  async getPhotoboothDuoByRoom(roomId: string): Promise<PhotoboothDuoRecord | null> {
    const { data, error } = await this.client
      .from('photobooth_duos')
      .select('*')
      .eq('room_id', roomId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as PhotoboothDuoRecord) || null;
  }

  async upsertPhotoboothDuo(input: UpsertPhotoboothDuoInput): Promise<PhotoboothDuoRecord> {
    const { data, error } = await this.client
      .from('photobooth_duos')
      .upsert(input, { onConflict: 'room_id' })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as PhotoboothDuoRecord;
  }

  async getPublicStats() {
    const [roomsRes, reportsRes, lettersRes] = await Promise.all([
      this.client.from('rooms').select('id', { count: 'exact', head: true }),
      this.client.from('reports').select('id', { count: 'exact', head: true }),
      this.client.from('letters').select('word_count').eq('status', 'sealed'),
    ]);
    const sealedRows = (lettersRes.data || []) as Array<{ word_count?: number }>;
    return {
      totalRooms: roomsRes.count ?? 0,
      totalLetters: sealedRows.length,
      totalReports: reportsRes.count ?? 0,
      totalWords: sealedRows.reduce((sum, r) => sum + Number(r.word_count || 0), 0),
    };
  }
}
