/**
 * Curated Holiday & Storybook Photo Booth Stickers
 * inspired by The Gingerbread Shop & Other Half.
 * Pure inline SVG strings so they render identically on DOM trays AND HTML5 Canvas exports!
 */

export interface PhotoboothStickerDef {
  id: string;
  label: string;
  svg: string;
  defaultScale?: number;
}

export const PHOTOBOOTH_STICKERS: readonly PhotoboothStickerDef[] = [
  {
    id: 'paper_heart',
    label: 'Paper Heart',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <path d="M50 86 C20 64 10 46 10 31 C10 18 20 10 32 10 C40 10 46 15 50 22 C54 15 60 10 68 10 C80 10 90 18 90 31 C90 46 80 64 50 86 Z" fill="#C8342E" stroke="#4A1A17" stroke-width="4" stroke-linejoin="round"/>
      <path d="M50 22 L50 84" stroke="rgba(255,244,230,0.45)" stroke-width="2.5" stroke-dasharray="4 4"/>
      <path d="M25 27 Q31 20 39 23" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="4" stroke-linecap="round"/>
    </svg>`,
  },
  {
    id: 'santa_hat',
    label: 'Santa Hat',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <path d="M16 68 Q28 24 62 20 Q80 18 86 44 Q72 34 62 40 Q66 54 74 68 Z" fill="#C8342E" stroke="#4A1A17" stroke-width="4" stroke-linejoin="round"/>
      <rect x="12" y="63" width="66" height="17" rx="8.5" fill="#FFF8EC" stroke="#4A2E22" stroke-width="3.5"/>
      <circle cx="85" cy="46" r="10" fill="#FFF8EC" stroke="#4A2E22" stroke-width="3.5"/>
    </svg>`,
  },
  {
    id: 'beanie',
    label: 'Knit Beanie',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <circle cx="50" cy="18" r="10" fill="#FFF8EC" stroke="#4A2E22" stroke-width="3.5"/>
      <path d="M20 68 C20 34 34 24 50 24 C66 24 80 34 80 68 Z" fill="#2E6A4E" stroke="#234232" stroke-width="4"/>
      <path d="M23 50 Q50 42 77 50" fill="none" stroke="#F4CF67" stroke-width="5" stroke-dasharray="6 5"/>
      <rect x="16" y="62" width="68" height="17" rx="8" fill="#C8342E" stroke="#4A1A17" stroke-width="3.5"/>
    </svg>`,
  },
  {
    id: 'bow',
    label: 'Ribbon Bow',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <path d="M46 50 L28 84 L40 78 L48 56 Z" fill="#C8342E" stroke="#4A1A17" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M54 50 L72 84 L60 78 L52 56 Z" fill="#C8342E" stroke="#4A1A17" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M48 48 C24 22 8 34 14 54 C19 68 38 60 48 52 Z" fill="#DF4C44" stroke="#4A1A17" stroke-width="3.8"/>
      <path d="M52 48 C76 22 92 34 86 54 C81 68 62 60 52 52 Z" fill="#DF4C44" stroke="#4A1A17" stroke-width="3.8"/>
      <circle cx="50" cy="49" r="9.5" fill="#F4CF67" stroke="#4A2E22" stroke-width="3.5"/>
    </svg>`,
  },
  {
    id: 'chrome_star',
    label: 'Gold Star',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <defs>
        <linearGradient id="sg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#FFF7D6"/>
          <stop offset="50%" stop-color="#F2C85B"/>
          <stop offset="100%" stop-color="#C88E2B"/>
        </linearGradient>
      </defs>
      <path d="M50 8 L61 36 L91 38 L67 57 L75 87 L50 70 L25 87 L33 57 L9 38 L39 36 Z" fill="url(#sg)" stroke="#5A3C12" stroke-width="3.8" stroke-linejoin="round"/>
    </svg>`,
  },
  {
    id: 'holly',
    label: 'Holly Berry',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <path d="M50 56 Q20 26 12 48 Q26 62 18 76 Q42 74 50 56 Z" fill="#2E6A4E" stroke="#1E4432" stroke-width="3.5"/>
      <path d="M50 56 Q80 26 88 48 Q74 62 82 76 Q58 74 50 56 Z" fill="#3B7E5E" stroke="#1E4432" stroke-width="3.5"/>
      <circle cx="50" cy="46" r="8.5" fill="#C8342E" stroke="#4A1A17" stroke-width="3"/>
      <circle cx="41" cy="56" r="8" fill="#DF4840" stroke="#4A1A17" stroke-width="3"/>
      <circle cx="59" cy="56" r="8" fill="#DF4840" stroke="#4A1A17" stroke-width="3"/>
    </svg>`,
  },
  {
    id: 'candy_cane',
    label: 'Candy Cane',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <path d="M36 42 C36 20 68 20 68 42 L68 84" fill="none" stroke="#4A1A17" stroke-width="20" stroke-linecap="round"/>
      <path d="M36 42 C36 20 68 20 68 42 L68 84" fill="none" stroke="#FFF8EC" stroke-width="14" stroke-linecap="round"/>
      <path d="M36 42 C36 20 68 20 68 42 L68 84" fill="none" stroke="#C8342E" stroke-width="14" stroke-linecap="butt" stroke-dasharray="10 10"/>
    </svg>`,
  },
  {
    id: 'glasses',
    label: 'Cozy Glasses',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <circle cx="30" cy="52" r="18" fill="rgba(255,248,236,0.45)" stroke="#382E28" stroke-width="5"/>
      <circle cx="70" cy="52" r="18" fill="rgba(255,248,236,0.45)" stroke="#382E28" stroke-width="5"/>
      <path d="M48 52 Q50 47 52 52" fill="none" stroke="#382E28" stroke-width="5"/>
      <path d="M12 48 L6 44 M88 48 L94 44" stroke="#382E28" stroke-width="5" stroke-linecap="round"/>
    </svg>`,
  },
  {
    id: 'scarf',
    label: 'Red Scarf',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <rect x="14" y="34" width="72" height="22" rx="10" fill="#C8342E" stroke="#4A1A17" stroke-width="3.8"/>
      <rect x="56" y="48" width="20" height="38" rx="6" fill="#B52B25" stroke="#4A1A17" stroke-width="3.8"/>
      <line x1="26" y1="36" x2="26" y2="54" stroke="#F4CF67" stroke-width="4.5"/>
      <line x1="42" y1="36" x2="42" y2="54" stroke="#FFF8EC" stroke-width="4.5"/>
      <line x1="58" y1="74" x2="74" y2="74" stroke="#F4CF67" stroke-width="4.5"/>
    </svg>`,
  },
  {
    id: 'mittens',
    label: 'Mittens',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <rect x="26" y="22" width="42" height="52" rx="21" fill="#C8342E" stroke="#4A1A17" stroke-width="3.8"/>
      <rect x="58" y="42" width="22" height="16" rx="8" fill="#C8342E" stroke="#4A1A17" stroke-width="3.8"/>
      <rect x="22" y="64" width="50" height="16" rx="7" fill="#FFF8EC" stroke="#4A2E22" stroke-width="3.5"/>
      <path d="M47 36 L47 54 M38 45 L56 45" stroke="#FFF8EC" stroke-width="3.2" stroke-linecap="round"/>
    </svg>`,
  },
  {
    id: 'gingerbread',
    label: 'Cookie',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <circle cx="50" cy="27" r="15" fill="#B9773F" stroke="#5A371A" stroke-width="3.5"/>
      <path d="M22 47 L78 47 M36 47 L30 84 M64 47 L70 84" stroke="#5A371A" stroke-width="19" stroke-linecap="round"/>
      <path d="M22 47 L78 47 M36 47 L30 84 M64 47 L70 84" stroke="#B9773F" stroke-width="12" stroke-linecap="round"/>
      <rect x="34" y="41" width="32" height="28" rx="10" fill="#B9773F"/>
      <circle cx="44" cy="25" r="2.5" fill="#FFF8EC"/><circle cx="56" cy="25" r="2.5" fill="#FFF8EC"/>
      <path d="M44 32 Q50 37 56 32" fill="none" stroke="#FFF8EC" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="50" cy="51" r="3.5" fill="#C8342E"/><circle cx="50" cy="62" r="3.5" fill="#2E6A4E"/>
    </svg>`,
  },
  {
    id: 'snowflake',
    label: 'Snowflake',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <g stroke="#FFF8EC" stroke-width="6" stroke-linecap="round">
        <line x1="50" y1="12" x2="50" y2="88"/>
        <line x1="17" y1="31" x2="83" y2="69"/>
        <line x1="83" y1="31" x2="17" y2="69"/>
      </g>
      <g stroke="#5C8BB5" stroke-width="3" stroke-linecap="round">
        <line x1="50" y1="14" x2="50" y2="86"/>
        <line x1="19" y1="32" x2="81" y2="68"/>
        <line x1="81" y1="32" x2="19" y2="68"/>
      </g>
      <circle cx="50" cy="50" r="8" fill="#FFF8EC" stroke="#5C8BB5" stroke-width="3"/>
    </svg>`,
  },
];

export const STICKER_BY_ID = new Map<string, PhotoboothStickerDef>(
  PHOTOBOOTH_STICKERS.map((s) => [s.id, s])
);

export function stickerToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
