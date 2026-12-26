import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function Modal({ isOpen, onClose, title, subtitle, size = 'md', children }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="wcims-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wcims-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`wcims-modal wcims-modal-${size}`}>
        <div className="wcims-modal-header">
          <div>
            <h3 id="wcims-modal-title">{title}</h3>
            {subtitle && <p className="wcims-modal-subtitle">{subtitle}</p>}
          </div>
          <button
            type="button"
            className="wcims-modal-close"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>
        <div className="wcims-modal-body">{children}</div>
      </div>
    </div>
  );
}
