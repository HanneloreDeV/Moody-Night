import styles from './Button.module.css';
import { cx } from '../../lib/cx.js';

export default function Button({
  variant = 'primary',
  size,
  className = '',
  href,
  icon,
  label,
  active = false,
  children,
  ...rest
}) {
  const resolvedVariant = variant === 'glass' ? 'secondary' : variant;
  const isIcon = resolvedVariant === 'icon';
  const classes = cx(
    styles.btn,
    styles[`btn-${resolvedVariant}`],
    isIcon && styles['btn-glass'],
    size === 'small' && styles['btn-small'],
    isIcon && active && styles['is-active'],
    className,
  );

  const content = isIcon ? (
    <>
      <span className={styles['btn-icon-glyph']}>{icon ?? children}</span>
      {label && <span className={styles['btn-icon-label']}>{label}</span>}
    </>
  ) : children;

  const labelProps = isIcon ? { 'aria-label': label, title: label } : {};

  if (href) {
    return <a className={classes} href={href} {...labelProps} {...rest}>{content}</a>;
  }
  return <button type="button" className={classes} {...labelProps} {...rest}>{content}</button>;
}
