import styles from './Header.module.css';
import { CastIcon, LogoMark, SlidersIcon } from './Icons.jsx';
import { cx } from '../lib/cx.js';

export const VIEWS = [
  { id: 'home', label: 'Home' },
  { id: 'movies', label: 'Movies' },
  { id: 'series', label: 'Series' },
  { id: 'together', label: 'Watch together' },
];

export function viewHref(view) {
  return view === 'home' ? '#/' : `#/${view}`;
}

export function viewFromHash(hash = globalThis.location?.hash || '') {
  const id = String(hash || '').replace(/^#\/?/, '').split(/[/?]/)[0];
  return VIEWS.some((item) => item.id === id) ? id : 'home';
}

export default function Header({ view, onNavigate, onTune, cast }) {
  return (
    <header className={styles.topbar}>
      <button className={styles.brand} type="button" onClick={() => onNavigate('home')} aria-label="Moody night home">
        <span className={styles['brand-mark']}><LogoMark width="34" height="34" /></span>
        <span>moody night</span>
      </button>

      <nav className={styles['main-nav']} aria-label="Main views">
        {VIEWS.map((item) => (
          <a
            key={item.id}
            href={viewHref(item.id)}
            className={cx(styles['nav-pill'], view === item.id && styles['is-active'])}
            aria-current={view === item.id ? 'page' : undefined}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
              event.preventDefault();
              onNavigate(item.id);
            }}
          >
            {item.label}
          </a>
        ))}
      </nav>

      <div className={styles['topbar-actions']}>
        {cast?.available && (
          <button
            type="button"
            className={cx(styles['cast-button'], cast.connected && styles['is-connected'])}
            onClick={cast.onClick}
            aria-label={cast.connected ? 'Casting to TV' : 'Cast to TV'}
            title={cast.connected ? 'Connected to a TV' : 'Cast Moody night to your TV'}
          >
            <CastIcon width="19" height="19" />
            <span>{cast.connected ? 'Casting' : 'Cast'}</span>
          </button>
        )}
        {view === 'home' && (
          <button type="button" className={styles['tune-button']} onClick={onTune} aria-label="Tune my picks">
            <SlidersIcon width="18" height="18" />
            <span>Tune my picks</span>
          </button>
        )}
      </div>
    </header>
  );
}
