import styles from './Hero.module.css';
import { ExternalIcon, InfoIcon, StarIcon } from './Icons.jsx';
import { Badge } from './ui/Badge.jsx';
import Button from './ui/Button.jsx';
import { cx } from '../lib/cx.js';
import { largerBackground, ratingText, runtimeLabel, stremioAppUrl, stremioUrl } from '../lib/format.js';
import { hasTvBridge, openStremioOnTv } from '../lib/tvBridge.js';

export function HeroBackdrop({ featured }) {
  const background = featured?.meta?.background ? largerBackground(featured.meta.background) : '';
  const style = background ? { '--hero-image': `url("${background}")` } : undefined;
  return (
    <div className={cx(styles['hero-backdrop'], background && styles['has-image'])} style={style} aria-hidden="true">
      <div className={styles['hero-wash']} />
    </div>
  );
}

export default function Hero({ featured, mood, onMore, onDismiss, onOpen, onTune, isTv }) {
  if (!featured) {
    return (
      <section className={cx(styles['hero-copy'], styles['hero-empty'])} aria-labelledby="featured-empty-title">
        <h1 id="featured-empty-title" className={styles['hero-title']}>You have seen all our {mood?.label || 'featured'} picks.</h1>
        <div className={styles['hero-actions']}>
          {onTune && <Button onClick={onTune}>Tune my picks</Button>}
        </div>
      </section>
    );
  }

  const { meta, mood: featuredMood } = featured;
  // On web, Play opens the Stremio desktop app. In the Android TV app, the
  // bridge opens the Stremio TV app. In a plain TV browser it opens Stremio Web.
  const nativeTv = hasTvBridge();
  const href = nativeTv || !isTv ? stremioAppUrl(meta) : stremioUrl(meta);
  const metaBits = [];
  if (meta.year) metaBits.push(meta.year);
  if (meta.type !== 'series' && runtimeLabel(meta)) metaBits.push(runtimeLabel(meta));

  return (
    <section className={styles['hero-copy']} aria-labelledby="featured-title">
      <h1 id="featured-title" className={styles['hero-title']}>{meta.name}</h1>

      <div className={styles['hero-meta']}>
        {meta.rating ? (
          <span className={cx(styles['hero-badge'], styles['hero-rating'])} aria-label={`IMDb rating ${ratingText(meta)}`}><StarIcon width="16" height="16" /> {ratingText(meta)}</span>
        ) : null}
        <Badge type={meta.type} />
        {metaBits.length > 0 && (
          <span className={styles['hero-fact']}>{metaBits.join(' · ')}</span>
        )}
        {meta.genres.length > 0 && (
          <span className={styles['hero-genres']}>{meta.genres.slice(0, 3).join(' · ')}</span>
        )}
      </div>

      <div className={styles['hero-actions']}>
        <Button
          href={href}
          title={isTv ? undefined : 'Opens the Stremio desktop app. The browser asks to open “Freedom to Stream” first; that is Stremio.'}
          onClick={(event) => {
            const sent = onOpen(meta, featuredMood.id, 'hero');
            if (sent === true || (hasTvBridge() && openStremioOnTv(stremioAppUrl(meta)))) event.preventDefault();
          }}
        >
          Play in Stremio <ExternalIcon width="17" height="17" />
        </Button>
        <Button variant="glass" onClick={() => onMore({ meta, mood: featuredMood })}>
          <InfoIcon width="17" height="17" /> More info
        </Button>
        <Button variant="glass" onClick={() => onDismiss(meta)}>
          Not for me
        </Button>
      </div>
      {isTv && <p className="tv-hint">Use the arrow keys to move. Press OK to choose.</p>}
    </section>
  );
}
