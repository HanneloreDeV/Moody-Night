import { TypeIcon } from '../Icons.jsx';
import styles from './Badge.module.css';

export function typeKind(type) {
  return type === 'series' ? 'series' : 'movie';
}

export function typeLabel(type) {
  return type === 'series' ? 'Series' : 'Movie';
}

export function Badge({ type }) {
  const kind = typeKind(type);
  return (
    <span className={`${styles.badge} ${styles[`badge-${kind}`]}`}>
      <TypeIcon type={kind} width="16" height="16" />
      {typeLabel(kind)}
    </span>
  );
}
