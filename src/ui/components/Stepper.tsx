import { IconMinus, IconPlus } from '../icons/icons';

export function Stepper({ value, onChange, min = 0, max = 999, step = 1, label, format }: { value: number; onChange: (n: number) => void; min?: number; max?: number; step?: number; label: string; format?: (n: number) => string }) {
  const set = (n: number) => onChange(Math.min(max, Math.max(min, Math.round(n * 100) / 100)));
  return (
    <div class="stepper" role="group" aria-label={label}>
      <button type="button" onClick={() => set(value - step)} aria-label={`Moins (${label})`} disabled={value <= min}>
        <IconMinus width={18} height={18} />
      </button>
      <output aria-live="polite">{format ? format(value) : value}</output>
      <button type="button" onClick={() => set(value + step)} aria-label={`Plus (${label})`} disabled={value >= max}>
        <IconPlus width={18} height={18} />
      </button>
    </div>
  );
}
