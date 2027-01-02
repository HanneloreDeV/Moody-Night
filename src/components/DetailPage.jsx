import styles from './DetailPage.module.css';
import rowStyles from './MoodRow.module.css';
import { useEffect, useState } from 'react';
import HeroInfo from './HeroInfo.jsx';
import {
  FaArrowLeft,
  FaBookmark,
  FaCircleCheck,
  FaHeart,
  FaPlay,
  FaRegBookmark,
  FaRegCircleCheck,
  FaRegHeart,
  FaRegThumbsDown,
  FaRegThumbsUp,
  FaThumbsDown,
  FaThumbsUp,
} from 'react-icons/fa6';
import { ExternalIcon } from './Icons.jsx';
import { TitleCard } from './MoodRow.jsx';
import Button from './ui/Button.jsx';
import { fetchTitleExtra } from '../lib/catalog.js';
import { fetchTmdbReviews, tmdbEnabled, tmdbReviewUrl } from '../lib/tmdb.js';
import {
  fallbackGradient,
  largerPoster,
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
  dismissedStatus = false,
  onPlay,
  likeStatus = null,
  onRate,
  savedStatus = false,
  onSave,
  watchedStatus = false,
  onWatched,
  stremioConnected = false,
  isTv,
}) {
  const { meta } = detail;
  const [imageFailed, setImageFailed] = useState(false);
  const [extra, setExtra] = useState(undefined);
  const [playingTrailer, setPlayingTrailer] = useState(false);
  const [reviews, setReviews] = useState(null);
  const poster = largerPoster(meta.poster);
  const showImage = poster && !imageFailed;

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
    // Only a different title resets the page. Filling in missing info for the
    // same title must not clear the trailer and reviews.
  }, [meta.id, meta.type]);

  const playHref = hasTvBridge() || !isTv ? stremioAppUrl(meta) : stremioUrl(meta);
  const trailerId = extra?.trailers?.[0] || '';
  const imdbReviewHref = `https://www.imdb.com/title/${meta.id}/reviews`;
  const tmdbHref = tmdbReviewUrl(reviews?.type || (meta.type === 'series' ? 'tv' : 'movie'), reviews?.tmdbId || extra?.moviedbId || '');

  return (
    <main className={styles['detail-page']} aria-labelledby="detail-title">
      <div className={styles['detail-top']}>
        <Button variant="secondary" size="small" className={styles['detail-back']} onClick={onBack}>
          <FaArrowLeft size={14} aria-hidden="true" /> Back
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
          <HeroInfo
            meta={meta}
            titleId="detail-title"
            descriptionFallback="No description is available for this title."
          >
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
            {stremioConnected && (
              <>
                <Button
                  variant="icon"
                  disabled={!onWatched}
                  aria-pressed={watchedStatus}
                  active={watchedStatus}
                  label={watchedStatus ? 'Watched' : 'Mark as watched'}
                  icon={watchedStatus ? <FaCircleCheck size={18} /> : <FaRegCircleCheck size={18} />}
                  onClick={() => onWatched?.(!watchedStatus)}
                />
                <Button
                  variant="icon"
                  disabled={!onSave}
                  aria-pressed={savedStatus}
                  active={savedStatus}
                  label={savedStatus ? 'Saved' : 'Save for later'}
                  icon={savedStatus ? <FaBookmark size={17} /> : <FaRegBookmark size={17} />}
                  onClick={() => onSave?.(!savedStatus)}
                />
                <Button
                  variant="icon"
                  disabled={!onRate}
                  aria-pressed={likeStatus === 'liked'}
                  active={likeStatus === 'liked'}
                  label={likeStatus === 'liked' ? 'Liked' : 'Like'}
                  icon={likeStatus === 'liked' ? <FaThumbsUp size={18} /> : <FaRegThumbsUp size={18} />}
                  onClick={() => onRate?.(likeStatus === 'liked' ? null : 'liked')}
                />
                <Button
                  variant="icon"
                  disabled={!onRate}
                  aria-pressed={likeStatus === 'loved'}
                  active={likeStatus === 'loved'}
                  label={likeStatus === 'loved' ? 'Loved' : 'Love'}
                  icon={likeStatus === 'loved' ? <FaHeart size={18} /> : <FaRegHeart size={18} />}
                  onClick={() => onRate?.(likeStatus === 'loved' ? null : 'loved')}
                />
              </>
            )}
            <Button
              variant="icon"
              aria-pressed={dismissedStatus}
              active={dismissedStatus}
              label="Not for me"
              icon={dismissedStatus ? <FaThumbsDown size={18} /> : <FaRegThumbsDown size={18} />}
              onClick={() => onDismiss?.(meta)}
            />
          </HeroInfo>
        </div>
      </section>

      {extra !== undefined && (
        <section className={styles['detail-section']} aria-labelledby="detail-cast-title">
          <h2 id="detail-cast-title">Cast & crew</h2>
          {extra?.director?.length > 0 && (
            <p className={styles['detail-note']}>
              <b>Directed by</b> {extra.director.join(', ')}
            </p>
          )}
          {extra?.cast?.length > 0 ? (
            <p className={styles['detail-note']}>
              {extra.cast.join(' · ')}
            </p>
          ) : (
            <p className={styles['detail-note']}>No cast information found for this title.</p>
          )}
        </section>
      )}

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
                <span className={styles['trailer-play']} aria-hidden="true"><FaPlay size={19} /></span>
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
          <h2 id="detail-similar-title">Matching this mood</h2>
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
        <h2 id="detail-seen-title">Because you loved these</h2>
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
            {stremioConnected
              ? 'No finished titles in your Stremio history share enough genres with this one yet.'
              : 'No similar titles in your Stremio history yet. Sign in to Stremio in Tune my picks to use your Stremio library and watch history.'}
          </p>
        )}
      </section>

      {tmdbEnabled && reviews?.error !== 'TMDB API key is not valid.' && (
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
      )}
    </main>
  );
}
