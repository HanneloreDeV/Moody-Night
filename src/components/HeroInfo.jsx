import styles from './Hero.module.css';
import { StarIcon } from './Icons.jsx';
import { Badge } from './ui/Badge.jsx';
import { cx } from '../lib/cx.js';
import { lengthLine, ratingText, runtimeLabel } from '../lib/format.js';

export default function HeroInfo({ meta, titleId, descriptionFallback = '', children }) {
  const facts = [];
  if (meta.year) facts.push(meta.year);
  const length = meta.type === 'series' ? lengthLine(meta) : runtimeLabel(meta);
  if (length) facts.push(length);
  const genres = (meta.genres || []).slice(0, 3).join(' · ');
  const description = meta.description || descriptionFallback;

  return (
    <div className={styles['hero-info']}>
      <h1 id={titleId} className={styles['hero-title']}>{meta.name}</h1>

      {(facts.length > 0 || genres) && (
        <div className={styles['hero-meta']}>
          {facts.length > 0 && (
            <span className={styles['hero-fact']}>{facts.join(' · ')}</span>
          )}
          {genres && (
            <span className={styles['hero-genres']}>{genres}</span>
          )}
        </div>
      )}

      <div className={cx(styles['hero-meta'], styles['hero-badges'])}>
        {meta.rating ? (
          <span className={cx(styles['hero-badge'], styles['hero-rating'])} aria-label={`IMDb rating ${ratingText(meta)}`}>
            <StarIcon width="16" height="16" /> {ratingText(meta)}
          </span>
        ) : null}
        <Badge type={meta.type} />
      </div>

      {description && (
        <p className={styles['hero-desc']}>{description}</p>
      )}

      {children && <div className={styles['hero-actions']}>{children}</div>}
    </div>
  );
}
