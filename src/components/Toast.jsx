import styles from './Toast.module.css';
import { CloseIcon } from './Icons.jsx';

export default function Toast({ toast, onAction, onClose }) {
  return (
    <div className={styles.toast} role="status" aria-live="polite">
      <span className={styles['toast-message']}>{toast.message}</span>
      {toast.action && (
        <button type="button" className={styles['toast-action']} onClick={onAction}>{toast.action.label}</button>
      )}
      <button type="button" className={styles['toast-close']} onClick={onClose} aria-label="Dismiss message">
        <CloseIcon width="16" height="16" />
      </button>
    </div>
  );
}
