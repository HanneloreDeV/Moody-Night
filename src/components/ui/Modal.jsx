import styles from './Modal.module.css';
import { useModal } from '../../hooks/useModal.js';
import { cx } from '../../lib/cx.js';

// Shared dialog frame: blurred backdrop, centered card and the modal behavior hook.
// The plain `modal-backdrop` class stays on the backdrop so TV navigation can
// find the elements inside the open dialog.
export default function Modal({
  labelledBy,
  onClose = null,
  closeOnBackdrop = true,
  className = '',
  cardClassName = '',
  children,
}) {
  const ref = useModal(onClose);

  return (
    <div
      className={cx(styles.backdrop, 'modal-backdrop', className)}
      onMouseDown={(event) => {
        if (closeOnBackdrop && onClose && event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={cx(styles.card, cardClassName)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        ref={ref}
      >
        {children}
      </div>
    </div>
  );
}
