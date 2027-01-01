import styles from './ui/filters.module.css';
import Chip from './ui/Chip.jsx';
import { AVOID_GENRES, MOODS } from '../lib/moods.js';
import { LENGTH_FILTERS, SEASON_FILTERS, SORT_OPTIONS } from '../lib/recommend.js';

export default function BrowseFilters({ type, category, sort, seasons, length, avoid, onCategory, onSort, onSeasons, onLength, onAvoid, onReset }) {
  return (
    <div className={`${styles['together-filters']} ${styles['browse-filters']}`}>
      <div className={styles['filter-line']}>
        <b className={styles['filter-label']}>Category</b>
        <div className={styles['chip-wrap']} role="group" aria-label="Category">
          <Chip active={category.length === 0} onClick={() => onCategory('all')}>
            All
          </Chip>
          {MOODS.map((mood) => (
            <Chip
              key={mood.id}
              active={category.includes(mood.id)}
              onClick={() => onCategory(mood.id)}
            >
              {mood.label}
            </Chip>
          ))}
        </div>
      </div>
      <div className={styles['filter-line']}>
        <b className={styles['filter-label']}>Sort order</b>
        <div className={styles['chip-wrap']} role="group" aria-label="Sort order">
          {SORT_OPTIONS.map((option) => (
            <Chip
              key={option.id}
              active={sort === option.id}
              onClick={() => onSort(option.id)}
            >
              {option.label}
            </Chip>
          ))}
        </div>
      </div>
      {type === 'series' && (
        <div className={styles['filter-line']}>
          <b className={styles['filter-label']}>Seasons</b>
          <div className={styles['chip-wrap']} role="group" aria-label="Number of seasons">
            {SEASON_FILTERS.map((option) => (
              <Chip
                key={option.id}
                active={seasons === option.id}
                onClick={() => onSeasons(option.id)}
              >
                {option.label}
              </Chip>
            ))}
          </div>
        </div>
      )}
      <div className={styles['filter-line']}>
        <b className={styles['filter-label']}>Length</b>
        <div className={styles['chip-wrap']} role="group" aria-label="Length">
          {LENGTH_FILTERS[type].map((option) => (
            <Chip
              key={option.id}
              active={length === option.id}
              onClick={() => onLength(option.id)}
            >
              {option.label}
            </Chip>
          ))}
        </div>
      </div>
      <div className={styles['filter-line']}>
        <b className={styles['filter-label']}>Not tonight</b>
        <div className={styles['chip-wrap']} role="group" aria-label="Genres to avoid">
          {AVOID_GENRES.map((genre) => (
            <Chip
              key={genre.id}
              tone="pink"
              active={avoid.includes(genre.id)}
              onClick={() => onAvoid(genre.id)}
            >
              {genre.label}
            </Chip>
          ))}
        </div>
      </div>
      {(category.length > 0 || sort !== 'recommended' || seasons !== 'any' || length !== 'any' || avoid.length > 0) && (
        <div className={styles['filter-line']}>
          <b className={styles['filter-label']} aria-hidden="true" />
          <div className={styles['chip-wrap']}>
            <Chip onClick={onReset}>Reset filters</Chip>
          </div>
        </div>
      )}
    </div>
  );
}
