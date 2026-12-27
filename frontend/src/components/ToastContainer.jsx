import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../hooks/useApp';

const ICON_MAP = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertCircle,
  info: Info,
};

export default function ToastContainer() {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="wcims-toast-container" aria-live="polite" aria-atomic="true">
      {toasts.map((toast) => {
        const Icon = ICON_MAP[toast.type] || Info;
        return (
          <div key={toast.id} className={`wcims-toast wcims-toast-${toast.type}`}>
            <Icon size={18} className="wcims-toast-icon" />
            <span className="wcims-toast-message">{toast.message}</span>
            <button
              type="button"
              className="wcims-toast-close"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
            >
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
