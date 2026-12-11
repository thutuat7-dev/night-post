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
