import styles from './Button.module.css';

// Shared pill button. Renders a link when `href` is given, otherwise a button.
export default function Button({ variant = 'primary', size, className = '', href, children, ...rest }) {
  const classes = [
    styles.btn,
    styles[`btn-${variant}`],
    size === 'small' ? styles['btn-small'] : '',
    className,
  ].filter(Boolean).join(' ');

  if (href) {
    return <a className={classes} href={href} {...rest}>{children}</a>;
  }
  return <button type="button" className={classes} {...rest}>{children}</button>;
}
