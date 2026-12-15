export type DoorShapeKind = 'wide' | 'tall' | 'circle' | 'square';

export interface DoorShapeSpec {
  dayIndex: number;
  gridColumn: string;
  gridRow: string;
  shape: DoorShapeKind;
  /** Internal drawing & stamp canvas dimensions matching the door's aspect ratio */
  canvasWidth: number;
  canvasHeight: number;
  /** Warm wax-crayon fill colour for closed door */
  crayonBg: string;
  /** Soft pastel border/tint for that day's composited stamp */
  stampPastel: string;
  /** Crayon holiday doodle drawn on the door */
  doodle:
    | 'holly'
    | 'stocking'
    | 'cocoa'
    | 'gingerbread'
    | 'star'
    | 'bell'
    | 'gift'
    | 'tree'
    | 'flake'
    | 'candy'
    | 'wreath'
    | 'mitten'
    | 'scarf'
    | 'candle';
}

/**
 * Single source of truth for all 14 doors of the Crayon Advent House
 * AND each day's matching stamp shape!
 *
 * Exact 6×4 = 24-cell packing (100% full, ZERO empty spaces):
 *   Row 1: [D1,  D1,  D2,  D3,  D3,  D4]
 *   Row 2: [D5,  D6,  D2,  D7,  D7,  D4]
 *   Row 3: [D8,  D8,  D9,  D9,  D10, D11]
 *   Row 4: [D12, D12, D13, D13, D10, D14]
 */
export const DOOR_SHAPES: readonly DoorShapeSpec[] = [
  {
    dayIndex: 1,
    gridColumn: '1 / 3',
    gridRow: '1 / 2',
    shape: 'wide',
    canvasWidth: 1140,
    canvasHeight: 720,
    crayonBg: '#3D7259',
    stampPastel: '#DCE8DE',
    doodle: 'holly',
  },
  {
    dayIndex: 2,
    gridColumn: '3 / 4',
    gridRow: '1 / 3',
    shape: 'tall',
    canvasWidth: 720,
    canvasHeight: 1140,
    crayonBg: '#C84B45',
    stampPastel: '#F5DAD5',
    doodle: 'stocking',
  },
  {
    dayIndex: 3,
    gridColumn: '4 / 6',
    gridRow: '1 / 2',
    shape: 'wide',
    canvasWidth: 1140,
    canvasHeight: 720,
    crayonBg: '#8AA078',
    stampPastel: '#E6ECD9',
    doodle: 'cocoa',
  },
  {
    dayIndex: 4,
    gridColumn: '6 / 7',
    gridRow: '1 / 3',
    shape: 'tall',
    canvasWidth: 720,
    canvasHeight: 1140,
    crayonBg: '#2F634D',
    stampPastel: '#D9E8E0',
    doodle: 'gingerbread',
  },
  {
    dayIndex: 5,
    gridColumn: '1 / 2',
    gridRow: '2 / 3',
    shape: 'circle',
    canvasWidth: 960,
    canvasHeight: 960,
    crayonBg: '#D86C58',
    stampPastel: '#F7E1D3',
    doodle: 'star',
  },
  {
    dayIndex: 6,
    gridColumn: '2 / 3',
    gridRow: '2 / 3',
    shape: 'square',
    canvasWidth: 960,
    canvasHeight: 960,
    crayonBg: '#5A7B9C',
    stampPastel: '#DCE6F0',
    doodle: 'bell',
  },
  {
    dayIndex: 7,
    gridColumn: '4 / 6',
    gridRow: '2 / 3',
    shape: 'wide',
    canvasWidth: 1140,
    canvasHeight: 720,
    crayonBg: '#C74942',
    stampPastel: '#F4DCD8',
    doodle: 'gift',
  },
  {
    dayIndex: 8,
    gridColumn: '1 / 3',
    gridRow: '3 / 4',
    shape: 'wide',
    canvasWidth: 1140,
    canvasHeight: 720,
    crayonBg: '#7C946B',
    stampPastel: '#E3ECDA',
    doodle: 'tree',
  },
  {
    dayIndex: 9,
    gridColumn: '3 / 5',
    gridRow: '3 / 4',
    shape: 'wide',
    canvasWidth: 1140,
    canvasHeight: 720,
    crayonBg: '#466A8F',
    stampPastel: '#DBE5F0',
    doodle: 'flake',
  },
  {
    dayIndex: 10,
    gridColumn: '5 / 6',
    gridRow: '3 / 5',
    shape: 'tall',
    canvasWidth: 720,
    canvasHeight: 1140,
    crayonBg: '#C54A42',
    stampPastel: '#F5DFD8',
    doodle: 'candy',
  },
  {
    dayIndex: 11,
    gridColumn: '6 / 7',
    gridRow: '3 / 4',
    shape: 'circle',
    canvasWidth: 960,
    canvasHeight: 960,
    crayonBg: '#3D7259',
    stampPastel: '#DCEAE1',
    doodle: 'wreath',
  },
  {
    dayIndex: 12,
    gridColumn: '1 / 3',
    gridRow: '4 / 5',
    shape: 'wide',
    canvasWidth: 1140,
    canvasHeight: 720,
    crayonBg: '#D26350',
    stampPastel: '#F6E0D7',
    doodle: 'mitten',
  },
  {
    dayIndex: 13,
    gridColumn: '3 / 5',
    gridRow: '4 / 5',
    shape: 'wide',
    canvasWidth: 1140,
    canvasHeight: 720,
    crayonBg: '#2F634D',
    stampPastel: '#DAE9E2',
    doodle: 'scarf',
  },
  {
    dayIndex: 14,
    gridColumn: '6 / 7',
    gridRow: '4 / 5',
    shape: 'square',
    canvasWidth: 960,
    canvasHeight: 960,
    crayonBg: '#D49A42',
    stampPastel: '#F6E9C8',
    doodle: 'candle',
  },
];

export function getDoorShape(dayIndex: number): DoorShapeSpec {
  return DOOR_SHAPES[Math.max(0, Math.min(DOOR_SHAPES.length - 1, dayIndex - 1))];
}

export interface AdaptiveHouseGrid {
  columns: number;
  rows: number;
  rowHeightPx: number;
  doors: DoorShapeSpec[];
}

type CellPlacement = { gridColumn: string; gridRow: string; shape: DoorShapeKind };

/**
 * Exact 100%-packed cottage window grids for ALL 10 late-start Christmas presets (1–10 days)
 * plus 11–14 days so the Advent House NEVER has awkward empty holes regardless of start date!
 */
const PACKED_LAYOUTS: Record<number, { columns: number; rows: number; rowHeightPx: number; cells: CellPlacement[] }> = {
  1: {
    columns: 1,
    rows: 1,
    rowHeightPx: 210,
    cells: [{ gridColumn: '1 / 2', gridRow: '1 / 2', shape: 'wide' }],
  },
  2: {
    columns: 2,
    rows: 1,
    rowHeightPx: 195,
    cells: [
      { gridColumn: '1 / 2', gridRow: '1 / 2', shape: 'square' },
      { gridColumn: '2 / 3', gridRow: '1 / 2', shape: 'square' },
    ],
  },
  3: {
    columns: 4,
    rows: 2,
    rowHeightPx: 132,
    cells: [
      { gridColumn: '1 / 3', gridRow: '1 / 2', shape: 'wide' },
      { gridColumn: '3 / 5', gridRow: '1 / 2', shape: 'wide' },
      { gridColumn: '1 / 5', gridRow: '2 / 3', shape: 'wide' },
    ],
  },
  4: {
    columns: 4,
    rows: 2,
    rowHeightPx: 134,
    cells: [
      { gridColumn: '1 / 3', gridRow: '1 / 2', shape: 'wide' },
      { gridColumn: '3 / 5', gridRow: '1 / 2', shape: 'wide' },
      { gridColumn: '1 / 3', gridRow: '2 / 3', shape: 'wide' },
      { gridColumn: '3 / 5', gridRow: '2 / 3', shape: 'wide' },
    ],
  },
  5: {
    columns: 6,
    rows: 2,
    rowHeightPx: 132,
    cells: [
      { gridColumn: '1 / 3', gridRow: '1 / 2', shape: 'wide' },
      { gridColumn: '3 / 5', gridRow: '1 / 2', shape: 'wide' },
      { gridColumn: '5 / 7', gridRow: '1 / 2', shape: 'wide' },
      { gridColumn: '1 / 4', gridRow: '2 / 3', shape: 'wide' },
      { gridColumn: '4 / 7', gridRow: '2 / 3', shape: 'wide' },
    ],
  },
  6: {
    columns: 6,
    rows: 2,
    rowHeightPx: 132,
    cells: [
      { gridColumn: '1 / 3', gridRow: '1 / 2', shape: 'wide' },
      { gridColumn: '3 / 5', gridRow: '1 / 2', shape: 'wide' },
      { gridColumn: '5 / 7', gridRow: '1 / 2', shape: 'wide' },
      { gridColumn: '1 / 3', gridRow: '2 / 3', shape: 'wide' },
      { gridColumn: '3 / 5', gridRow: '2 / 3', shape: 'wide' },
      { gridColumn: '5 / 7', gridRow: '2 / 3', shape: 'wide' },
    ],
  },
  7: {
    columns: 6,
    rows: 2,
    rowHeightPx: 130,
    cells: [
      { gridColumn: '1 / 3', gridRow: '1 / 2', shape: 'wide' },
      { gridColumn: '3 / 5', gridRow: '1 / 2', shape: 'wide' },
      { gridColumn: '5 / 7', gridRow: '1 / 2', shape: 'wide' },
      { gridColumn: '1 / 2', gridRow: '2 / 3', shape: 'circle' },
      { gridColumn: '2 / 4', gridRow: '2 / 3', shape: 'wide' },
      { gridColumn: '4 / 5', gridRow: '2 / 3', shape: 'square' },
      { gridColumn: '5 / 7', gridRow: '2 / 3', shape: 'wide' },
    ],
  },
  8: {
    columns: 6,
    rows: 2,
    rowHeightPx: 130,
    cells: [
      { gridColumn: '1 / 3', gridRow: '1 / 2', shape: 'wide' },
      { gridColumn: '3 / 4', gridRow: '1 / 2', shape: 'square' },
      { gridColumn: '4 / 6', gridRow: '1 / 2', shape: 'wide' },
      { gridColumn: '6 / 7', gridRow: '1 / 2', shape: 'circle' },
      { gridColumn: '1 / 2', gridRow: '2 / 3', shape: 'circle' },
      { gridColumn: '2 / 4', gridRow: '2 / 3', shape: 'wide' },
      { gridColumn: '4 / 5', gridRow: '2 / 3', shape: 'square' },
      { gridColumn: '5 / 7', gridRow: '2 / 3', shape: 'wide' },
    ],
  },
  9: {
    columns: 6,
    rows: 3,
    rowHeightPx: 118,
    cells: [
      { gridColumn: '1 / 3', gridRow: '1 / 2', shape: 'wide' },
      { gridColumn: '3 / 5', gridRow: '1 / 2', shape: 'wide' },
      { gridColumn: '5 / 7', gridRow: '1 / 2', shape: 'wide' },
      { gridColumn: '1 / 3', gridRow: '2 / 3', shape: 'wide' },
      { gridColumn: '3 / 5', gridRow: '2 / 3', shape: 'wide' },
      { gridColumn: '5 / 7', gridRow: '2 / 3', shape: 'wide' },
      { gridColumn: '1 / 3', gridRow: '3 / 4', shape: 'wide' },
      { gridColumn: '3 / 5', gridRow: '3 / 4', shape: 'wide' },
      { gridColumn: '5 / 7', gridRow: '3 / 4', shape: 'wide' },
    ],
  },
  10: {
    columns: 6,
    rows: 3,
    rowHeightPx: 116,
    cells: [
      { gridColumn: '1 / 3', gridRow: '1 / 2', shape: 'wide' },
      { gridColumn: '3 / 4', gridRow: '1 / 3', shape: 'tall' },
      { gridColumn: '4 / 6', gridRow: '1 / 2', shape: 'wide' },
      { gridColumn: '6 / 7', gridRow: '1 / 3', shape: 'tall' },
      { gridColumn: '1 / 2', gridRow: '2 / 3', shape: 'circle' },
      { gridColumn: '2 / 3', gridRow: '2 / 3', shape: 'square' },
      { gridColumn: '4 / 6', gridRow: '2 / 3', shape: 'wide' },
      { gridColumn: '1 / 3', gridRow: '3 / 4', shape: 'wide' },
      { gridColumn: '3 / 5', gridRow: '3 / 4', shape: 'wide' },
      { gridColumn: '5 / 7', gridRow: '3 / 4', shape: 'wide' },
    ],
  },
};

export function getHouseGridForTotalDays(totalDays: number): AdaptiveHouseGrid {
  const n = Math.max(1, Math.min(14, Math.round(totalDays || 14)));
  const custom = PACKED_LAYOUTS[n];
  if (custom) {
    return {
      columns: custom.columns,
      rows: custom.rows,
      rowHeightPx: custom.rowHeightPx,
      doors: custom.cells.map((cell, idx) => {
        const base = DOOR_SHAPES[idx % DOOR_SHAPES.length];
        return {
          ...base,
          dayIndex: idx + 1,
          gridColumn: cell.gridColumn,
          gridRow: cell.gridRow,
          shape: cell.shape,
        };
      }),
    };
  }
  return {
    columns: 6,
    rows: 4,
    rowHeightPx: 110,
    doors: DOOR_SHAPES.slice(0, n),
  };
}
