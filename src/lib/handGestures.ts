export interface HandLandmark {
  x: number;
  y: number;
  z?: number;
}

export type StrictGesture =
  | 'open_palm'
  | 'point_up'
  | 'ok_pinch'
  | 'peace_v'
  | 'closed_fist'
  | 'none';

export interface GestureClassification {
  gesture: StrictGesture;
  label: string;
  emoji: string;
  fingerStraight: {
    index: boolean;
    middle: boolean;
    ring: boolean;
    pinky: boolean;
    thumbOut: boolean;
  };
  fingerCurled: {
    index: boolean;
    middle: boolean;
    ring: boolean;
    pinky: boolean;
  };
  pinchRatio: number;
  vSpreadRatio: number;
  /** Mirrored normalized fingertip position (0..1) for steering Santa with OK Pinch */
  cursorX: number;
  cursorY: number;
}

/**
 * Fast, snappy 3-gesture sequence to summon the full Crayon Christmas Tree in ~3 seconds
 * without false triggers on relaxed/accidental hand movements!
 */
export const GESTURE_STEPS: Array<{
  stage: number;
  gesture: StrictGesture;
  name: string;
  emoji: string;
  instruction: string;
  effect: string;
}> = [
  {
    stage: 0,
    gesture: 'open_palm',
    name: 'Open Palm',
    emoji: '🖐️',
    instruction: 'Spread all 5 fingers wide',
    effect: 'Blooms the crayon Christmas tree & all your hung stamps',
  },
  {
    stage: 1,
    gesture: 'peace_v',
    name: 'Peace Sign (V)',
    emoji: '✌️',
    instruction: 'Hold index & middle in a clear V',
    effect: 'Lights up the golden crayon star, garlands & fairy lights',
  },
  {
    stage: 2,
    gesture: 'closed_fist',
    name: 'Closed Fist',
    emoji: '✊',
    instruction: 'Close all 4 fingers into a tight fist',
    effect: 'Pops up the crayon gift boxes & floating warm sparkles',
  },
];

function dist2(a: HandLandmark, b: HandLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function jointAngleDeg(a: HandLandmark, b: HandLandmark, c: HandLandmark): number {
  const az = (a.z || 0) * 0.6;
  const bz = (b.z || 0) * 0.6;
  const cz = (c.z || 0) * 0.6;

  const v1x = a.x - b.x;
  const v1y = a.y - b.y;
  const v1z = az - bz;

  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const v2z = cz - bz;

  const mag1 = Math.hypot(v1x, v1y, v1z);
  const mag2 = Math.hypot(v2x, v2y, v2z);
  if (mag1 < 1e-6 || mag2 < 1e-6) return 0;

  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y + v1z * v2z) / (mag1 * mag2)));
  return (Math.acos(cos) * 180) / Math.PI;
}

const GESTURE_META: Record<StrictGesture, { label: string; emoji: string }> = {
  open_palm: { label: 'Open Palm', emoji: '🖐️' },
  point_up: { label: '1 Finger Up', emoji: '☝️' },
  ok_pinch: { label: 'OK Pinch', emoji: '👌' },
  peace_v: { label: 'Peace V', emoji: '✌️' },
  closed_fist: { label: 'Closed Fist', emoji: '✊' },
  none: { label: '—', emoji: '' },
};

/**
 * Strict, anatomically verified 21-landmark hand gesture classifier.
 * Every finger must be clearly STRAIGHT (angle > ~150° & extended) or clearly CURLED (angle < ~124°).
 * Relaxed or ambiguous hands strictly return 'none' to prevent false triggers.
 */
export function classifyStrictHandGesture(lm: HandLandmark[]): GestureClassification {
  const empty: GestureClassification = {
    gesture: 'none',
    label: '—',
    emoji: '',
    fingerStraight: { index: false, middle: false, ring: false, pinky: false, thumbOut: false },
    fingerCurled: { index: false, middle: false, ring: false, pinky: false },
    pinchRatio: 1,
    vSpreadRatio: 0,
    cursorX: 0.5,
    cursorY: 0.5,
  };

  if (!lm || lm.length < 21) return empty;

  const wrist = lm[0];
  const palmSize = Math.max(0.05, dist2(wrist, lm[9]));

  const isStraight = (mcp: number, pip: number, dip: number, tip: number, minAngle = 150) => {
    const pipAng = jointAngleDeg(lm[mcp], lm[pip], lm[dip]);
    const dipAng = jointAngleDeg(lm[pip], lm[dip], lm[tip]);
    const tipDist = dist2(lm[tip], wrist);
    const pipDist = dist2(lm[pip], wrist);
    return (
      pipAng >= minAngle &&
      dipAng >= minAngle - 12 &&
      tipDist > pipDist * 1.14 &&
      tipDist > palmSize * 1.24
    );
  };

  const isCurled = (mcp: number, pip: number, dip: number, tip: number) => {
    const pipAng = jointAngleDeg(lm[mcp], lm[pip], lm[dip]);
    const tipDist = dist2(lm[tip], wrist);
    const pipDist = dist2(lm[pip], wrist);
    const mcpDist = dist2(lm[mcp], wrist);
    return (
      pipAng <= 130 &&
      (tipDist < pipDist * 1.06 || tipDist < mcpDist * 1.22) &&
      tipDist < palmSize * 1.3
    );
  };

  const indexStraight = isStraight(5, 6, 7, 8, 148);
  const middleStraight = isStraight(9, 10, 11, 12, 146);
  const ringStraight = isStraight(13, 14, 15, 16, 144);
  const pinkyStraight = isStraight(17, 18, 19, 20, 140);

  const indexCurled = isCurled(5, 6, 7, 8);
  const middleCurled = isCurled(9, 10, 11, 12);
  const ringCurled = isCurled(13, 14, 15, 16);
  const pinkyCurled = isCurled(17, 18, 19, 20);

  const thumbOut =
    dist2(lm[4], lm[17]) > dist2(lm[3], lm[17]) * 1.08 &&
    dist2(lm[4], lm[5]) > palmSize * 0.42;
  const thumbTucked =
    dist2(lm[4], lm[6]) < palmSize * 0.85 ||
    dist2(lm[4], lm[10]) < palmSize * 0.85 ||
    dist2(lm[4], lm[9]) < palmSize * 0.82 ||
    dist2(lm[4], lm[5]) < palmSize * 0.78;

  const pinchRatio = dist2(lm[4], lm[8]) / palmSize;
  const vSpreadRatio = dist2(lm[8], lm[12]) / palmSize;
  const knuckleGap = Math.max(0.02, dist2(lm[5], lm[9]));
  const hasClearVSpread = vSpreadRatio >= 0.36 && dist2(lm[8], lm[12]) >= knuckleGap * 1.4;
  const indexPointingUp = lm[8].y < lm[5].y - palmSize * 0.25;
  const okExtendedCount =
    (middleStraight ? 1 : 0) + (ringStraight ? 1 : 0) + (pinkyStraight ? 1 : 0);

  let gesture: StrictGesture = 'none';

  if (indexCurled && middleCurled && ringCurled && pinkyCurled && thumbTucked) {
    gesture = 'closed_fist';
  } else if (
    pinchRatio <= 0.42 &&
    okExtendedCount >= 2 &&
    !middleCurled &&
    !ringCurled &&
    !pinkyCurled
  ) {
    gesture = 'ok_pinch';
  } else if (
    indexStraight &&
    middleStraight &&
    ringStraight &&
    pinkyStraight &&
    thumbOut &&
    pinchRatio >= 0.48
  ) {
    gesture = 'open_palm';
  } else if (
    indexStraight &&
    middleStraight &&
    ringCurled &&
    pinkyCurled &&
    hasClearVSpread
  ) {
    gesture = 'peace_v';
  } else if (
    indexStraight &&
    indexPointingUp &&
    middleCurled &&
    ringCurled &&
    pinkyCurled &&
    pinchRatio >= 0.36
  ) {
    gesture = 'point_up';
  }

  return {
    gesture,
    label: GESTURE_META[gesture].label,
    emoji: GESTURE_META[gesture].emoji,
    fingerStraight: {
      index: indexStraight,
      middle: middleStraight,
      ring: ringStraight,
      pinky: pinkyStraight,
      thumbOut,
    },
    fingerCurled: {
      index: indexCurled,
      middle: middleCurled,
      ring: ringCurled,
      pinky: pinkyCurled,
    },
    pinchRatio,
    vSpreadRatio,
    cursorX: 1 - (lm[8].x + lm[4].x) * 0.5,
    cursorY: (lm[8].y + lm[4].y) * 0.5,
  };
}
