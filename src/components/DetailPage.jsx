import styles from './DetailPage.module.css';
import heroStyles from './Hero.module.css';
import rowStyles from './MoodRow.module.css';
import { useEffect, useState } from 'react';
import { ExternalIcon, StarIcon } from './Icons.jsx';
import { TitleCard } from './MoodRow.jsx';
import { Badge } from './ui/Badge.jsx';
import Button from './ui/Button.jsx';
import { cx } from '../lib/cx.js';
import { fetchTitleExtra } from '../lib/catalog.js';
import { fetchTmdbReviews, tmdbEnabled, tmdbReviewUrl } from '../lib/tmdb.js';
import {
  fallbackGradient,
  largerPoster,
  lengthLine,
  ratingText,
  runtimeLabel,
  stremioAppUrl,
  stremioUrl,
} from '../lib/format.js';
import { hasTvBridge, openStremioOnTv } from '../lib/tvBridge.js';

function reviewDate(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export default function DetailPage({
  detail,
  similar,
  seenSimilar,
  onBack,
  onOpenCard,
  onPreview,
  onPreviewEnd,
  onDismiss,
  onPlay,
  isTv,
}) {
  const { meta } = detail;
  const [imageFailed, setImageFailed] = useState(false);
  const [extra, setExtra] = useState(undefined);
  const [playingTrailer, setPlayingTrailer] = useState(false);
  const [reviews, setReviews] = useState(null);
  const poster = largerPoster(meta.poster);
  const showImage = poster && !imageFailed;
  const kind = meta.type === 'series' ? 'series' : 'movies';

  useEffect(() => {
    let cancelled = false;
    setImageFailed(false);
    setExtra(undefined);
    setPlayingTrailer(false);
    setReviews(null);

    (async () => {
      const info = await fetchTitleExtra(meta);
      if (cancelled) return;
      setExtra(info);
      const result = await fetchTmdbReviews(meta, info?.moviedbId || '');
      if (!cancelled) setReviews(result);
    })();

    return () => { cancelled = true; };
  }, [meta]);

  const facts = [];
  if (meta.year) facts.push(meta.year);
  if (meta.type === 'series') facts.push(lengthLine(meta));
  else if (runtimeLabel(meta)) facts.push(runtimeLabel(meta));
  const genres = meta.genres?.slice(0, 3).join(' · ') || '';
  const playHref = hasTvBridge() || !isTv ? stremioAppUrl(meta) : stremioUrl(meta);
  const trailerId = extra?.trailers?.[0] || '';
  const imdbReviewHref = `https://www.imdb.com/title/${meta.id}/reviews`;
  const tmdbHref = tmdbReviewUrl(reviews?.type || (meta.type === 'series' ? 'tv' : 'movie'), reviews?.tmdbId || extra?.moviedbId || '');

  return (
    <main className={styles['detail-page']} aria-labelledby="detail-title">
      <div className={styles['detail-top']}>
        <Button variant="glass" size="small" className={styles['detail-back']} onClick={onBack}>
          ← Back
        </Button>
      </div>

      <section className={styles['detail-hero']}>
        <div className={styles['detail-poster']} style={{ background: fallbackGradient(meta.id) }}>
          {showImage && (
            <img
              src={poster}
              alt=""
              loading="eager"
              decoding="async"
              draggable="false"
              onError={() => setImageFailed(true)}
            />
          )}
        </div>

        <div className={styles['detail-info']}>
          <h1 id="detail-title">{meta.name}</h1>
          <div className={cx(heroStyles['hero-meta'], styles['detail-meta'])}>
            {meta.rating ? (
              <span className={cx(heroStyles['hero-badge'], heroStyles['hero-rating'])} aria-label={`IMDb rating ${ratingText(meta)}`}><StarIcon width="16" height="16" /> {ratingText(meta)}</span>
            ) : null}
            <Badge type={meta.type} />
            {facts.length > 0 && (
              <span className={heroStyles['hero-fact']}>{facts.join(' · ')}</span>
            )}
            {genres && (
              <span className={heroStyles['hero-genres']}>{genres}</span>
            )}
          </div>
          <p className={styles['detail-desc']}>{meta.description || 'No description is available for this title.'}</p>

          <div className={styles['detail-actions']}>
            <Button
              href={playHref}
              title={isTv ? undefined : 'Opens the Stremio desktop app. The browser asks to open “Freedom to Stream” first; that is Stremio.'}
              onClick={(event) => {
                onPlay?.(event);
                if (hasTvBridge() && openStremioOnTv(stremioAppUrl(meta))) event.preventDefault();
              }}
            >
              Play in Stremio <ExternalIcon width="17" height="17" />
            </Button>
            <Button variant="glass" onClick={() => onDismiss(meta)}>
              Not for me
            </Button>
          </div>
        </div>
      </section>

      {extra !== undefined && (
        <section className={styles['detail-section']} aria-labelledby="detail-trailer-title">
          <h2 id="detail-trailer-title">Trailer</h2>
          {trailerId ? (
            playingTrailer ? (
              <div className={styles['trailer-frame']}>
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(trailerId)}?autoplay=1&rel=0`}
                  title={`${meta.name} trailer`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                />
              </div>
            ) : (
              <button type="button" className={styles['trailer-launch']} onClick={() => setPlayingTrailer(true)}>
                <span className={styles['trailer-play']} aria-hidden="true">▶</span>
                <span className={styles['trailer-launch-text']}>
                  <b>Watch trailer</b>
                  <span>{meta.name}</span>
                </span>
              </button>
            )
          ) : (
            <p className={styles['detail-note']}>{extra ? 'No trailer was found for this title.' : 'Looking for a trailer…'}</p>
          )}
        </section>
      )}

      {similar?.length > 0 && (
        <section className={styles['detail-section']} aria-labelledby="detail-similar-title">
          <h2 id="detail-similar-title">Similar {kind}</h2>
          <div className={rowStyles['row-scroller']} role="list">
            {similar.map((item) => (
              <div className={rowStyles['row-item']} role="listitem" key={item.id}>
                <TitleCard
                  meta={item}
                  moodId={detail.mood?.id}
                  onOpen={onOpenCard}
                  onPreview={onPreview}
                  onPreviewEnd={onPreviewEnd}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      <section className={styles['detail-section']} aria-labelledby="detail-seen-title">
        <h2 id="detail-seen-title">Similar {kind} you've already seen</h2>
        {seenSimilar?.length > 0 ? (
          <div className={rowStyles['row-scroller']} role="list">
            {seenSimilar.map((item) => (
              <div className={rowStyles['row-item']} role="listitem" key={item.id}>
                <TitleCard
                  meta={item}
                  moodId={detail.mood?.id}
                  onOpen={onOpenCard}
                  onPreview={onPreview}
                  onPreviewEnd={onPreviewEnd}
                />
              </div>
            ))}
          </div>
        ) : (
          <p className={styles['detail-note']}>
            No similar {kind} in your Stremio history yet. Sign in to Stremio in Tune my picks to use your Stremio library and watch history.
          </p>
        )}
      </section>

      <section className={styles['detail-section']} aria-labelledby="detail-reviews-title">
        <h2 id="detail-reviews-title">Reviews</h2>
        {reviews?.reviews?.length > 0 ? (
          <div className={styles['review-grid']}>
            {reviews.reviews.map((review) => (
              <article className={styles['review-card']} key={review.id}>
                <header className={styles['review-head']}>
                  <b>{review.author}</b>
                  {review.rating != null && <span className={styles['review-rating']}>{review.rating}/10</span>}
                </header>
                {review.date && <span className={styles['review-date']}>{reviewDate(review.date)}</span>}
                <p className={styles['review-text']}>{review.content}</p>
                {review.url && (
                  <a className={styles['review-link']} href={review.url} target="_blank" rel="noopener noreferrer">
                    Read full review on TMDB
                  </a>
                )}
              </article>
            ))}
          </div>
        ) : (
          <p className={styles['detail-note']}>
            {!tmdbEnabled
              ? 'Review text needs a free TMDB API key. Add VITE_TMDB_API_KEY to .env.local and restart the app to show reviews here.'
              : reviews === null
                ? 'Looking for reviews…'
                : reviews.error || 'No reviews yet for this title.'}
          </p>
        )}
        <div className={styles['review-links']}>
          <a href={imdbReviewHref} target="_blank" rel="noopener noreferrer">IMDb reviews</a>
          {tmdbHref && <a href={tmdbHref} target="_blank" rel="noopener noreferrer">TMDB reviews</a>}
        </div>
      </section>
    </main>
  );
}
