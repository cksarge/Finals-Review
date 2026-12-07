import { AnimatePresence, motion } from 'framer-motion';
import { useToasts } from '../store/toasts';

export function Toasts() {
  const { toasts, dismiss } = useToasts();
  return (
    <div className="toasts" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.button key={t.id} className={`toast tone-${t.tone ?? 'info'}`} onClick={() => dismiss(t.id)}
            initial={{ opacity: 0, y: 30, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 60 }}
            layout>
            <span className="toast-icon">{t.icon}</span>
            <span>
              <strong>{t.title}</strong>
              {t.body && <small>{t.body}</small>}
            </span>
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}
