import styles from './Hero.module.css';
import HeroInfo from './HeroInfo.jsx';
import { ExternalIcon, InfoIcon, ThumbsDownIcon } from './Icons.jsx';
import Button from './ui/Button.jsx';
import { cx } from '../lib/cx.js';
import { largerBackground, stremioAppUrl, stremioUrl } from '../lib/format.js';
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

  return (
    <section className={styles['hero-copy']} aria-labelledby="featured-title">
      <HeroInfo meta={meta} titleId="featured-title">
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
        <Button variant="secondary" onClick={() => onMore({ meta, mood: featuredMood })}>
          <InfoIcon width="17" height="17" /> More info
        </Button>
        <Button variant="secondary" onClick={() => onDismiss(meta)}>
          <ThumbsDownIcon width="17" height="17" /> Not for me
        </Button>
      </HeroInfo>
      {isTv && <p className="tv-hint">Use the arrow keys to move. Press OK to choose.</p>}
    </section>
  );
}
