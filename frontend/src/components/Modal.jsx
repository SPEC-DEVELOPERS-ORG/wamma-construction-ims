import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

const FOCUSABLE = 'button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])';

export default function Modal({ isOpen, onClose, title, subtitle, size = 'md', children }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const prevActive = document.activeElement;
    const node = dialogRef.current;
    const focusables = () =>
      Array.from(node?.querySelectorAll(FOCUSABLE) || []).filter(
        (el) => !el.disabled && el.getAttribute('aria-hidden') !== 'true'
      );
    const first = focusables()[0];
    if (first) first.focus();

    const handleKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = focusables();
      if (items.length === 0) {
        e.preventDefault();
        node?.focus?.();
        return;
      }
      const current = document.activeElement;
      const idx = items.indexOf(current);
      if (e.shiftKey) {
        if (idx <= 0) {
          e.preventDefault();
          items[items.length - 1].focus();
        }
      } else if (idx === items.length - 1) {
        e.preventDefault();
        items[0].focus();
      }
    };
    document.addEventListener('keydown', handleKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = prevOverflow;
      if (prevActive && typeof prevActive.focus === 'function') prevActive.focus();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="wcims-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`wcims-modal wcims-modal-${size}`} ref={dialogRef} tabIndex={-1}>
        <div className="wcims-modal-header">
          <div>
            <h3 id={titleId}>{title}</h3>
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
