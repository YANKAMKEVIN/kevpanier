import type { JSX, SVGAttributes } from 'preact';
import type { Aisle } from '../../domain/types';

/** Jeu d'icônes dessiné pour Panier : trait 1,8 px, extrémités arrondies, grille 24. */
type P = SVGAttributes<SVGSVGElement>;

function Svg({ children, ...p }: P & { children: JSX.Element | JSX.Element[] }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" {...p}>
      {children}
    </svg>
  );
}

export const IconList = (p: P) => (
  <Svg {...p}>
    <path d="M5 7.5h1M5 12h1M5 16.5h1" stroke-width="2.6" />
    <path d="M9.5 7.5H19M9.5 12H19M9.5 16.5h6" />
  </Svg>
);
export const IconBasket = (p: P) => (
  <Svg {...p}>
    <path d="M3.5 10h17l-1.6 8.2a2 2 0 0 1-2 1.6H7.1a2 2 0 0 1-2-1.6Z" />
    <path d="m8 10 3-6M16 10l-3-6M9 14v2.5M12 14v2.5M15 14v2.5" />
  </Svg>
);
export const IconCalendar = (p: P) => (
  <Svg {...p}>
    <rect x="3.5" y="5" width="17" height="15" rx="3" />
    <path d="M3.5 9.5h17M8 3v4M16 3v4" />
    <path d="M8 13.5h2M14 13.5h2M8 16.5h2" stroke-width="2.2" />
  </Svg>
);
export const IconClock = (p: P) => (
  <Svg {...p}>
    <path d="M4.2 13a8 8 0 1 0 1.6-6.2" />
    <path d="M4 4v3.5h3.5M12 8v4.2l2.8 1.8" />
  </Svg>
);
export const IconHome = (p: P) => (
  <Svg {...p}>
    <path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19Z" />
    <circle cx="12" cy="12.5" r="2" />
    <path d="M8.5 20.5c.4-2.4 1.8-3.8 3.5-3.8s3.1 1.4 3.5 3.8" />
  </Svg>
);
export const IconPlus = (p: P) => (
  <Svg {...p}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);
export const IconMinus = (p: P) => (
  <Svg {...p}>
    <path d="M5 12h14" />
  </Svg>
);
export const IconCheck = (p: P) => (
  <Svg {...p}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Svg>
);
export const IconClose = (p: P) => (
  <Svg {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Svg>
);
export const IconTrash = (p: P) => (
  <Svg {...p}>
    <path d="M4.5 7h15M10 4h4M6.5 7l.8 11.3A2 2 0 0 0 9.3 20h5.4a2 2 0 0 0 2-1.7L17.5 7M10 11v5M14 11v5" />
  </Svg>
);
export const IconShare = (p: P) => (
  <Svg {...p}>
    <path d="M12 15V3.5M7.5 8 12 3.5 16.5 8" />
    <path d="M5 12.5V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5.5" />
  </Svg>
);
export const IconDownload = (p: P) => (
  <Svg {...p}>
    <path d="M12 3.5V15M7.5 10.5 12 15l4.5-4.5" />
    <path d="M5 17v1a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-1" />
  </Svg>
);
export const IconEdit = (p: P) => (
  <Svg {...p}>
    <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16Z" />
    <path d="m13.5 6.5 4 4" />
  </Svg>
);
export const IconSparkle = (p: P) => (
  <Svg {...p}>
    <path d="M12 3.5c.6 3.9 2.6 5.9 6.5 6.5-3.9.6-5.9 2.6-6.5 6.5-.6-3.9-2.6-5.9-6.5-6.5 3.9-.6 5.9-2.6 6.5-6.5Z" />
    <path d="M18.5 15.5c.3 1.6 1 2.3 2.5 2.5-1.5.2-2.2.9-2.5 2.5-.3-1.6-1-2.3-2.5-2.5 1.5-.2 2.2-.9 2.5-2.5Z" stroke-width="1.5" />
  </Svg>
);
export const IconChevronUp = (p: P) => (
  <Svg {...p}>
    <path d="m6 15 6-6 6 6" />
  </Svg>
);
export const IconChevronDown = (p: P) => (
  <Svg {...p}>
    <path d="m6 9 6 6 6-6" />
  </Svg>
);
export const IconChevronRight = (p: P) => (
  <Svg {...p}>
    <path d="m9 6 6 6-6 6" />
  </Svg>
);
export const IconChevronLeft = (p: P) => (
  <Svg {...p}>
    <path d="m15 6-6 6 6 6" />
  </Svg>
);
export const IconStore = (p: P) => (
  <Svg {...p}>
    <path d="M4 9.5 5.5 4h13L20 9.5M4 9.5h16M4 9.5c0 1.5 1.2 2.5 2.7 2.5S9.3 11 9.3 9.5c0 1.5 1.2 2.5 2.7 2.5s2.7-1 2.7-2.5c0 1.5 1.2 2.5 2.6 2.5S20 11 20 9.5" />
    <path d="M5.5 12v8h13v-8M10 20v-4.5h4V20" />
  </Svg>
);
export const IconUsers = (p: P) => (
  <Svg {...p}>
    <circle cx="9" cy="8.5" r="3.2" />
    <path d="M3.5 19.5c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5" />
    <path d="M15.5 5.6a3 3 0 0 1 0 5.8M17.5 14.8c1.6.6 2.7 2.1 3 4.7" />
  </Svg>
);
export const IconUpload = (p: P) => (
  <Svg {...p}>
    <path d="M12 15V3.5M7.5 8 12 3.5 16.5 8" />
    <path d="M5 17v1a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-1" />
  </Svg>
);
export const IconFlag = (p: P) => (
  <Svg {...p}>
    <path d="M5.5 20.5V4.5M5.5 5c4-2 6.5 2 11.5 0v8c-5 2-7.5-2-11.5 0" />
  </Svg>
);
export const IconSun = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
  </Svg>
);
export const IconTimer = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="13" r="7.5" />
    <path d="M12 9v4l2.5 1.5M9.5 2.5h5" />
  </Svg>
);
export const IconSearch = (p: P) => (
  <Svg {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4 4" />
  </Svg>
);
export const IconRefresh = (p: P) => (
  <Svg {...p}>
    <path d="M19.5 12a7.5 7.5 0 0 1-13 5.1M4.5 12a7.5 7.5 0 0 1 13-5.1" />
    <path d="M17.5 3.5v3.4h-3.4M6.5 20.5v-3.4h3.4" />
  </Svg>
);

/* ——— Rayons ——— */

const AISLE_PATHS: Record<Aisle, JSX.Element> = {
  'fruits-legumes': (
    <>
      <path d="M12 8.5c-4.5-2-8 .8-7.5 5.2.4 4 3.2 6.8 5.6 6.3.9-.2 1.3-.6 1.9-.6s1 .4 1.9.6c2.4.5 5.2-2.3 5.6-6.3.5-4.4-3-7.2-7.5-5.2Z" />
      <path d="M12 8.5c0-2.2.8-4 2.6-5M12 6.5c-1.5-1.8-3.6-2-5-1.3 1 1.7 2.8 2.4 5 1.3Z" />
    </>
  ),
  boulangerie: (
    <>
      <path d="M3.5 15.5c-.7-4.2 3.3-8 8.5-8s9.2 3.8 8.5 8c-.2 1.2-1.2 2-2.4 2H5.9c-1.2 0-2.2-.8-2.4-2Z" />
      <path d="m8 10.5 1.5 3M12 9.5v3.6M16 10.5l-1.5 3" />
    </>
  ),
  cremerie: (
    <>
      <path d="M8.5 3.5h7M9 3.5v2.8L6.5 10v9a1.5 1.5 0 0 0 1.5 1.5h8a1.5 1.5 0 0 0 1.5-1.5v-9L15 6.3V3.5" />
      <path d="M6.5 12.5c2 1 3.5-1 5.5 0s3.5 1 5.5 0" />
    </>
  ),
  boucherie: (
    <>
      <path d="M14.5 4.5c3.3.6 5.6 3.4 5 6.8-.6 3.6-4 5.4-7.4 5.7l-3.6 3.3a1.8 1.8 0 0 1-2.6-2.5l3.1-3.8C8.4 10.4 10 3.7 14.5 4.5Z" />
      <circle cx="14.6" cy="10.2" r="1.7" />
    </>
  ),
  poissonnerie: (
    <>
      <path d="M3.5 12c3-4.5 8.5-6 13-2.5L20.5 6v12l-4-3.5c-4.5 3.5-10 2-13-2.5Z" />
      <circle cx="8" cy="11.3" r="0.9" fill="currentColor" stroke="none" />
      <path d="M11.5 9.5c.8 1.6.8 3.4 0 5" />
    </>
  ),
  traiteur: (
    <>
      <path d="M4 14.5h16a8 8 0 0 1-16 0Z" />
      <path d="M12 10.5v-2M12 8.5a2 2 0 1 0-2-2M3 14.5h18" />
      <path d="M8 4.5c.4 1 .4 2 0 3M16 4.5c.4 1 .4 2 0 3" stroke-width="1.5" />
    </>
  ),
  'epicerie-salee': (
    <>
      <rect x="5.5" y="7" width="13" height="13.5" rx="2" />
      <path d="M7.5 7V5a1.5 1.5 0 0 1 1.5-1.5h6A1.5 1.5 0 0 1 16.5 5v2M5.5 11.5h13M5.5 16h13" />
    </>
  ),
  'epicerie-sucree': (
    <>
      <path d="M12 20.5c4.2 0 7.5-2.8 7.5-6.5 0-2.4-1.8-3.5-3.5-3.5-1.2 0-2 .5-2.5 1 .2-2.5-.6-5-1.5-7.5-.9 2.5-1.7 5-1.5 7.5-.5-.5-1.3-1-2.5-1-1.7 0-3.5 1.1-3.5 3.5 0 3.7 3.3 6.5 7.5 6.5Z" />
      <path d="M9 15.5c.8 1.2 1.8 1.8 3 1.8s2.2-.6 3-1.8" />
    </>
  ),
  monde: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.4 2.5 3.5 5.3 3.5 8.5s-1.1 6-3.5 8.5M12 3.5C9.6 6 8.5 8.8 8.5 12s1.1 6 3.5 8.5" />
    </>
  ),
  surgeles: (
    <>
      <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9" />
      <path d="m9.5 4.5 2.5 2 2.5-2M9.5 19.5l2.5-2 2.5 2M4 11l3 1-.6 3M20 13l-3-1 .6-3" stroke-width="1.5" />
    </>
  ),
  boissons: (
    <>
      <path d="M10 3.5h4v3l1.8 2.4c.5.7.7 1.4.7 2.2v8a1.4 1.4 0 0 1-1.4 1.4H8.9a1.4 1.4 0 0 1-1.4-1.4v-8c0-.8.2-1.5.7-2.2L10 6.5Z" />
      <path d="M7.5 13h9v4.5h-9" />
    </>
  ),
  bebe: (
    <>
      <path d="M9.5 3.5h5M10 3.5v2.5M14 3.5v2.5" />
      <rect x="7.5" y="6" width="9" height="14.5" rx="3.5" />
      <path d="M7.5 11h3M7.5 14h3M7.5 17h3" stroke-width="1.5" />
    </>
  ),
  hygiene: (
    <>
      <path d="M9 9.5h6l.8 9.3a1.6 1.6 0 0 1-1.6 1.7H9.8a1.6 1.6 0 0 1-1.6-1.7Z" />
      <path d="M10.5 9.5v-3h3v3M13.5 6.5V4.5H10M10 4.5H8" />
      <circle cx="17.8" cy="5.2" r="1" />
      <circle cx="19.5" cy="8.5" r="0.7" />
    </>
  ),
  entretien: (
    <>
      <path d="M8.5 9h5l1 3.5V19a1.5 1.5 0 0 1-1.5 1.5H8a1.5 1.5 0 0 1-1.5-1.5v-6.5Z" />
      <path d="M9.5 9V6.5h3V9M12.5 6.5h3.5l1.5 2M16 4.5h-5v2" />
      <path d="M18.5 11.5v.01M20 13.5v.01M18.5 15.5v.01" stroke-width="2.4" />
    </>
  ),
  animaux: (
    <>
      <ellipse cx="12" cy="15.5" rx="4" ry="3.5" />
      <circle cx="6.2" cy="10.5" r="1.8" />
      <circle cx="9.5" cy="6.5" r="1.8" />
      <circle cx="14.5" cy="6.5" r="1.8" />
      <circle cx="17.8" cy="10.5" r="1.8" />
    </>
  ),
  maison: (
    <>
      <path d="M9 3.5h6l1.5 7h-9Z" />
      <path d="M12 10.5V18M8.5 20.5h7M10 18h4" />
    </>
  ),
  autre: (
    <>
      <path d="M6 8.5h12l-1 11a1.5 1.5 0 0 1-1.5 1.4h-7A1.5 1.5 0 0 1 7 19.5Z" />
      <path d="M9 11V7a3 3 0 0 1 6 0v4" />
    </>
  ),
};

/** Teinte de chaque rayon (fond pâle + trait), pensée pour rester lisible en clair comme en sombre. */
export const AISLE_TONE: Record<Aisle, string> = {
  'fruits-legumes': '#4f8a3c',
  boulangerie: '#b7802a',
  cremerie: '#4a7fb5',
  boucherie: '#b5443a',
  poissonnerie: '#2f8a99',
  traiteur: '#a0603a',
  'epicerie-salee': '#8a6d3b',
  'epicerie-sucree': '#c26a8a',
  monde: '#d07a23',
  surgeles: '#5c8fd1',
  boissons: '#3d8f6f',
  bebe: '#d18aa7',
  hygiene: '#7c6bb8',
  entretien: '#3f8fb0',
  animaux: '#9c7a4a',
  maison: '#6f7d74',
  autre: '#7d887f',
};

export function AisleIcon({ aisle, size = 22 }: { aisle: Aisle; size?: number }) {
  return (
    <Svg width={size} height={size}>
      {AISLE_PATHS[aisle]}
    </Svg>
  );
}

export function AisleBadge({ aisle, size = 36 }: { aisle: Aisle; size?: number }) {
  const tone = AISLE_TONE[aisle];
  return (
    <span class="aisle-badge" style={{ '--tone': tone, width: `${size}px`, height: `${size}px` }}>
      <AisleIcon aisle={aisle} size={Math.round(size * 0.6)} />
    </span>
  );
}
