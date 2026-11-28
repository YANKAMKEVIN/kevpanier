/** Illustrations d'états vides, dessinées à la main en SVG (aucun fichier à télécharger). */

export function BasketIllustration() {
  return (
    <svg viewBox="0 0 200 140" aria-hidden="true">
      <ellipse cx="100" cy="128" rx="74" ry="7" fill="var(--paper-2)" />
      <path d="M62 40c8-22 24-30 38-30s30 8 38 30" fill="none" stroke="var(--mustard)" stroke-width="7" stroke-linecap="round" />
      <path d="M118 38c10-14 24-14 30-8-6 8-18 12-30 8Z" fill="var(--leaf-2)" />
      <path d="M96 44c-3-14 3-26 14-30 3 12-3 24-14 30Z" fill="var(--leaf)" />
      <circle cx="82" cy="52" r="15" fill="var(--clay)" />
      <path d="M82 37c1-4 4-6 7-6" stroke="var(--leaf)" stroke-width="3" stroke-linecap="round" fill="none" />
      <path d="M118 46c14 0 20 8 20 14h-40c0-6 6-14 20-14Z" fill="var(--mustard)" />
      <path d="M30 58h140l-14 58a10 10 0 0 1-9.7 7.6H53.7A10 10 0 0 1 44 115.6Z" fill="var(--card)" stroke="var(--ink)" stroke-width="4" stroke-linejoin="round" />
      <path d="M26 58h148" stroke="var(--ink)" stroke-width="6" stroke-linecap="round" />
      <path d="M70 74v34M100 74v34M130 74v34" stroke="var(--line)" stroke-width="5" stroke-linecap="round" />
    </svg>
  );
}

export function PlateIllustration() {
  return (
    <svg viewBox="0 0 200 140" aria-hidden="true">
      <ellipse cx="100" cy="128" rx="70" ry="7" fill="var(--paper-2)" />
      <circle cx="100" cy="72" r="50" fill="var(--card)" stroke="var(--ink)" stroke-width="4" />
      <circle cx="100" cy="72" r="34" fill="none" stroke="var(--line)" stroke-width="4" />
      <path d="M86 70c6-12 22-12 28 0-6 10-22 10-28 0Z" fill="var(--clay)" />
      <circle cx="94" cy="62" r="6" fill="var(--leaf-2)" />
      <circle cx="108" cy="80" r="5" fill="var(--mustard)" />
      <path d="M30 30v26c0 6 8 6 8 0V30M34 30v90" stroke="var(--ink)" stroke-width="4" stroke-linecap="round" fill="none" />
      <path d="M166 120V30c-10 6-12 24-12 40h12" stroke="var(--ink)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none" />
    </svg>
  );
}

export function ReceiptIllustration() {
  return (
    <svg viewBox="0 0 200 140" aria-hidden="true">
      <ellipse cx="100" cy="128" rx="60" ry="7" fill="var(--paper-2)" />
      <path d="M62 14h76v104l-9.5-7-9.5 7-9.5-7-9.5 7-9.5-7-9.5 7-9.5-7-9.5 7Z" fill="var(--card)" stroke="var(--ink)" stroke-width="4" stroke-linejoin="round" />
      <path d="M76 36h48M76 52h32M76 68h40M76 84h24" stroke="var(--line)" stroke-width="5" stroke-linecap="round" />
      <circle cx="146" cy="40" r="18" fill="var(--leaf)" />
      <path d="m138 40 6 6 10-11" stroke="var(--on-accent)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none" />
    </svg>
  );
}
