import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useAdmin } from '../hooks/useAdmin';

export default function ToastContainer() {
  const { toasts, dismissToast } = useAdmin();
  if (!toasts.length) return null;

  return (
    <div className="adm-toast-wrap" aria-live="polite">
      {toasts.map((t) => {
        const Icon = t.type === 'error' || t.type === 'warning' ? AlertCircle : t.type === 'info' ? Info : CheckCircle2;
        return (
          <div key={t.id} className={`adm-toast adm-toast-${t.type}`}>
            <Icon size={17} />
            <span>{t.message}</span>
            <button type="button" onClick={() => dismissToast(t.id)} aria-label="Close">
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
