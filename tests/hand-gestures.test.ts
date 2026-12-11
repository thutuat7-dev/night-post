import { describe, expect, it } from 'vitest';
import { classifyStrictHandGesture, type HandLandmark } from '@/lib/handGestures';

/**
 * Helper to synthesize an anatomically valid 21-point MediaPipe hand pose
 * (palmSize ≈ 0.20, wrist at (0.5, 0.8), MCP knuckles near y = 0.6).
 */
function buildHand(opts: {
  index: 'straight' | 'curled' | 'relaxed' | 'pinch';
  middle: 'straight' | 'curled' | 'relaxed';
  ring: 'straight' | 'curled' | 'relaxed';
  pinky: 'straight' | 'curled' | 'relaxed';
  thumb: 'out' | 'tucked' | 'pinch';
  vSpread?: boolean;
}): HandLandmark[] {
  const lm: HandLandmark[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.7, z: 0 }));
  lm[0] = { x: 0.5, y: 0.82, z: 0 }; // wrist

  const setFinger = (
    mcpIdx: number,
    baseX: number,
    mode: 'straight' | 'curled' | 'relaxed' | 'pinch',
    tipOffsetX = 0
  ) => {
    const mcp = { x: baseX, y: 0.62, z: 0 };
    lm[mcpIdx] = mcp;
    if (mode === 'straight') {
      lm[mcpIdx + 1] = { x: baseX + tipOffsetX * 0.35, y: 0.50, z: 0 };
      lm[mcpIdx + 2] = { x: baseX + tipOffsetX * 0.7, y: 0.40, z: 0 };
      lm[mcpIdx + 3] = { x: baseX + tipOffsetX, y: 0.30, z: 0 };
    } else if (mode === 'curled') {
      lm[mcpIdx + 1] = { x: baseX, y: 0.56, z: -0.02 };
      lm[mcpIdx + 2] = { x: baseX, y: 0.64, z: -0.04 };
      lm[mcpIdx + 3] = { x: baseX, y: 0.70, z: -0.02 };
    } else if (mode === 'pinch') {
      lm[mcpIdx + 1] = { x: baseX - 0.02, y: 0.54, z: 0 };
      lm[mcpIdx + 2] = { x: baseX - 0.05, y: 0.53, z: 0 };
      lm[mcpIdx + 3] = { x: 0.38, y: 0.54, z: 0 };
    } else {
      // Relaxed half-bent finger (angle ~135°): neither straight nor curled!
      lm[mcpIdx + 1] = { x: baseX, y: 0.54, z: 0 };
      lm[mcpIdx + 2] = { x: baseX + 0.03, y: 0.49, z: -0.05 };
      lm[mcpIdx + 3] = { x: baseX + 0.05, y: 0.51, z: -0.08 };
    }
  };

  setFinger(5, 0.43, opts.index, opts.vSpread ? -0.05 : 0);
  setFinger(9, 0.49, opts.middle, opts.vSpread ? 0.05 : 0);
  setFinger(13, 0.55, opts.ring);
  setFinger(17, 0.60, opts.pinky);

  // Thumb landmarks 1..4
  lm[1] = { x: 0.44, y: 0.76, z: 0 };
  lm[2] = { x: 0.39, y: 0.70, z: 0 };
  if (opts.thumb === 'out') {
    lm[3] = { x: 0.34, y: 0.63, z: 0 };
    lm[4] = { x: 0.28, y: 0.56, z: 0 };
  } else if (opts.thumb === 'pinch') {
    lm[3] = { x: 0.37, y: 0.61, z: 0 };
    lm[4] = { x: 0.38, y: 0.55, z: 0 };
  } else {
    lm[3] = { x: 0.42, y: 0.65, z: 0 };
    lm[4] = { x: 0.46, y: 0.62, z: 0 };
  }

  return lm;
}

describe('Strict 6-gesture hand classifier (no false triggers)', () => {
  it('detects Open Palm, Point Up, OK Pinch, Peace V, and Closed Fist exclusively', () => {
    expect(
      classifyStrictHandGesture(
        buildHand({ index: 'straight', middle: 'straight', ring: 'straight', pinky: 'straight', thumb: 'out' })
      ).gesture
    ).toBe('open_palm');

    expect(
      classifyStrictHandGesture(
        buildHand({ index: 'straight', middle: 'curled', ring: 'curled', pinky: 'curled', thumb: 'tucked' })
      ).gesture
    ).toBe('point_up');

    expect(
      classifyStrictHandGesture(
        buildHand({ index: 'pinch', middle: 'straight', ring: 'straight', pinky: 'straight', thumb: 'pinch' })
      ).gesture
    ).toBe('ok_pinch');

    expect(
      classifyStrictHandGesture(
        buildHand({ index: 'straight', middle: 'straight', ring: 'curled', pinky: 'curled', thumb: 'tucked', vSpread: true })
      ).gesture
    ).toBe('peace_v');

    expect(
      classifyStrictHandGesture(
        buildHand({ index: 'curled', middle: 'curled', ring: 'curled', pinky: 'curled', thumb: 'tucked' })
      ).gesture
    ).toBe('closed_fist');
  });

  it('rejects relaxed or ambiguous hands as "none" so nothing false-triggers', () => {
    expect(
      classifyStrictHandGesture(
        buildHand({ index: 'relaxed', middle: 'relaxed', ring: 'relaxed', pinky: 'relaxed', thumb: 'tucked' })
      ).gesture
    ).toBe('none');

    // Peace fingers stuck together (not a clear V) -> rejected!
    expect(
      classifyStrictHandGesture(
        buildHand({ index: 'straight', middle: 'straight', ring: 'curled', pinky: 'curled', thumb: 'tucked', vSpread: false })
      ).gesture
    ).toBe('none');

    // Pinching without other 3 fingers clearly straight -> rejected!
    expect(
      classifyStrictHandGesture(
        buildHand({ index: 'pinch', middle: 'curled', ring: 'curled', pinky: 'curled', thumb: 'pinch' })
      ).gesture
    ).toBe('none');
  });
});
