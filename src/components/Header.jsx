import { useState } from 'react';
import styles from './Header.module.css';
import { CastIcon, LogoMark, SlidersIcon } from './Icons.jsx';
import { cx } from '../lib/cx.js';
import { matchRoute, viewHref } from '../lib/route.js';

export const VIEWS = [
  { id: 'home', label: 'Home' },
  { id: 'movies', label: 'Movies' },
  { id: 'series', label: 'Series' },
  { id: 'saved', label: 'Saved' },
  { id: 'liked', label: 'Liked' },
];

export { viewHref };

export function viewFromHash(hash = globalThis.location?.hash || '') {
  return matchRoute(hash).view;
}

export default function Header({ view, onNavigate, onTune, cast }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = (target) => {
    setMenuOpen(false);
    onNavigate(target);
  };
  return (
    <header className={styles.topbar}>
      <button className={styles.brand} type="button"             onClick={() => navigate('home')} aria-label="Moody night home">
        <span className={styles['brand-mark']}><LogoMark width="34" height="34" /></span>
        <span>moody night</span>
      </button>

      <button
        type="button"
        className={styles['hamburger']}
        aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        aria-expanded={menuOpen}
        aria-controls="main-nav"
        onClick={() => setMenuOpen((open) => !open)}
      >
        <span />
        <span />
        <span />
      </button>

      <nav id="main-nav" className={cx(styles['main-nav'], menuOpen && styles['is-open'])} aria-label="Main views">
        {VIEWS.map((item) => (
          <a
            key={item.id}
            href={viewHref(item.id)}
            className={cx(styles['nav-pill'], view === item.id && styles['is-active'])}
            aria-current={view === item.id ? 'page' : undefined}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
              event.preventDefault();
              navigate(item.id);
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
