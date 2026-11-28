import { useStore } from '../store';

export function Toasts() {
  const { toasts, dismissToast } = useStore();
  return (
    <div class="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div class={`toast ${t.tone ?? ''}`} key={t.id}>
          <span>{t.text}</span>
          {t.undo && (
            <button
              onClick={() => {
                t.undo?.();
                dismissToast(t.id);
              }}
            >
              Annuler
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
