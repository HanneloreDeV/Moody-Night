import styles from './Chip.module.css';

// Shared filter chip. `tone` picks the active color: warm or pink.
export default function Chip({ active, tone = 'warm', className = '', children, ...rest }) {
  const classes = [
    styles['choice-chip'],
    active ? styles[`is-${tone}`] : '',
    className,
  ].filter(Boolean).join(' ');

  return <button type="button" className={classes} aria-pressed={active} {...rest}>{children}</button>;
}
