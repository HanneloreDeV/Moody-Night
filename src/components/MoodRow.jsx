import styles from './MoodRow.module.css';
import { useState } from 'react';
import { FaPlay } from 'react-icons/fa6';
import { CheckIcon, StarIcon, TypeIcon } from './Icons.jsx';
import { typeKind } from './ui/Badge.jsx';
import { cx } from '../lib/cx.js';
import { detailHref, matchRoute } from '../lib/route.js';
import { fallbackGradient, largerPoster, lengthLine, ratingText, runtimeLabel, stremioUrl } from '../lib/format.js';

function titleFacts(meta) {
  const bits = [];
  if (meta.year) bits.push(meta.year);
  bits.push(meta.type === 'series' ? lengthLine(meta) : runtimeLabel(meta) || 'Movie');
  return bits;
}

export function TitleCard({ meta, moodId, onOpen, size = 'normal', onPreview, onPreviewEnd, className = '', watched }) {
  const isWatched = watched ?? Boolean(meta?.watched);
  const [imageFailed, setImageFailed] = useState(false);
  const poster = largerPoster(meta.poster);
  const showImage = poster && !imageFailed;
  const startPreview = () => onPreview?.(meta, moodId);
  const endPreview = () => onPreviewEnd?.();

  return (
    <a
      className={cx(styles['title-card'], styles[`title-card-${size}`], className)}
      href={stremioUrl(meta)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        onOpen?.(meta, moodId, 'card');
      }}
      onMouseDown={(event) => {
        if (event.button !== 1) return;
        event.preventDefault();
        const from = matchRoute().view;
        window.open(detailHref(meta, from), '_blank', 'noopener,noreferrer');
      }}
      onAuxClick={(event) => {
        if (event.button !== 1) return;
        event.preventDefault();
        const from = matchRoute().view;
        window.open(detailHref(meta, from), '_blank', 'noopener,noreferrer');
      }}
      onMouseEnter={startPreview}
      onMouseLeave={endPreview}
      onFocus={startPreview}
      onBlur={endPreview}
      aria-label={`${meta.name}. ${meta.type === 'series' ? 'Series' : 'Movie'}${meta.rating ? `, IMDb ${ratingText(meta)}` : ''}. Open details.`}
      draggable="false"
    >
      <span className={styles['card-art']} style={{ background: fallbackGradient(meta.id) }}>
        {showImage && (
          <img
            src={poster}
            alt=""
            loading="lazy"
            decoding="async"
            draggable="false"
            onError={() => setImageFailed(true)}
          />
        )}
        <span className={styles['card-orb']} aria-hidden="true" />
      </span>
      <span className={styles['card-shade']} aria-hidden="true" />

      {meta.progress > 0 && (
        <span className={styles['card-progress']} aria-hidden="true">
          <span style={{ width: `${meta.progress}%` }} />
        </span>
      )}

      {meta.rating ? (
        <span className={styles['card-rating']} aria-hidden="true"><StarIcon width="13" height="13" /> {ratingText(meta)}</span>
      ) : null}
      {isWatched ? (
        <span className={cx(styles['card-type'], styles['card-type-watched'])} aria-hidden="true" title="Already watched">
          <CheckIcon width="14" height="14" />
        </span>
      ) : (
        <span className={cx(styles['card-type'], styles[`card-type-${typeKind(meta.type)}`])} aria-hidden="true">
          <TypeIcon type={meta.type} width="14" height="14" />
        </span>
      )}

      <span className={styles['card-text']}>
        <b>{meta.name}</b>
        <span>{lengthLine(meta)}</span>
      </span>
    </a>
  );
}

export function CardPreview({ meta }) {
  if (!meta) return null;
  const genres = meta.genres?.slice(0, 3).join(' · ') || '';
  return (
    <aside className={styles['card-preview']} aria-hidden="true">
      <b className={styles['card-preview-name']}>{meta.name}</b>
      <span className={styles['card-preview-meta']}>
        {titleFacts(meta).join(' · ')}
      </span>
      {genres && <span className={styles['card-preview-genres']}>{genres}</span>}
      {meta.description && <p className={styles['card-preview-desc']}>{meta.description}</p>}
      <span className={styles['card-preview-hint']}>Click or press OK for details</span>
    </aside>
  );
}

export default function MoodRow({ row, onOpen, onPreview, onPreviewEnd }) {
  const { mood, items } = row;

  return (
    <section
      className={cx(styles['mood-row'], mood.id === 'continue' && styles['mood-row-continue'])}
      aria-labelledby={mood.rowTitle ? `mood-row-${mood.id}` : undefined}
    >
      {mood.rowTitle && (
        <div className={styles['row-heading']}>
          <div className={styles['row-title-wrap']}>
            {mood.id === 'continue' && <span className={styles['row-play']} aria-hidden="true"><FaPlay size={13} /></span>}
            <h2 id={`mood-row-${mood.id}`}>{mood.rowTitle}</h2>
          </div>
        </div>
      )}
      <div className={styles['row-scroller']} role="list">
        {items.map((meta) => (
          <div className={styles['row-item']} role="listitem" key={meta.id}>
            <TitleCard
              meta={meta}
              moodId={row.moodIdFor ? row.moodIdFor(meta) : mood.id}
              onOpen={onOpen}
              onPreview={onPreview}
              onPreviewEnd={onPreviewEnd}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
