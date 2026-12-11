/**
 * 28 fixed non-overlapping hanging spots spread evenly over the Christmas tree.
 * Coordinates are in the tree SVG viewBox (360 x 470) so at 375px screen width
 * every ornament (approx 28x35px) has comfortable clearance with zero overlap.
 *
 * Rows from top to bottom (1 + 2 + 3 + 4 + 4 + 5 + 5 + 4 = 28 spots),
 * ordered by day 1..14, alternating between member A (brick red) and member B (pine green).
 */
export interface TreeSpot {
  index: number;
  x: number;
  y: number;
  tilt: number;
}

const ROW_CONFIG: Array<{ y: number; xs: number[] }> = [
  { y: 112, xs: [180] },
  { y: 152, xs: [152, 208] },
  { y: 192, xs: [126, 180, 234] },
  { y: 232, xs: [105, 155, 205, 255] },
  { y: 274, xs: [96, 152, 208, 264] },
  { y: 316, xs: [74, 127, 180, 233, 286] },
  { y: 358, xs: [64, 122, 180, 238, 296] },
  { y: 400, xs: [94, 152, 208, 266] },
];

export const TREE_VIEWBOX_WIDTH = 360;
export const TREE_VIEWBOX_HEIGHT = 470;
export const ORNAMENT_WIDTH = 30;
export const ORNAMENT_HEIGHT = 38;

export const TREE_SPOTS: TreeSpot[] = (() => {
  const spots: TreeSpot[] = [];
  const tilts = [-4, 3, -2, 4, -3, 2];
  let idx = 0;
  for (const row of ROW_CONFIG) {
    for (const x of row.xs) {
      spots.push({
        index: idx,
        x,
        y: row.y,
        tilt: tilts[idx % tilts.length],
      });
      idx += 1;
    }
  }
  return spots;
})();

/**
 * Deterministic slot index (0..27) ordered by day (1..14), alternating between brick_red (even) and pine_green (odd).
 */
export function getSpotIndexForLetter(dayIndex: number, stringColor: 'brick_red' | 'pine_green'): number {
  const base = (dayIndex - 1) * 2;
  return base + (stringColor === 'brick_red' ? 0 : 1);
}
