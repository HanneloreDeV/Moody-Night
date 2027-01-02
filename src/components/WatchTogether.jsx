import styles from './WatchTogether.module.css';
import filterStyles from './ui/filters.module.css';
import emptyStyles from './ui/empty.module.css';
import { useMemo, useState } from 'react';
import { AVOID_GENRES, LENGTH_FILTERS, MOODS, buildTogetherPicks } from '../lib/together.js';
import { SORT_OPTIONS } from '../lib/recommend.js';
import { cx } from '../lib/cx.js';
import { TitleCard } from './MoodRow.jsx';
import Button from './ui/Button.jsx';
import Chip from './ui/Chip.jsx';

export default function WatchTogether({ titles, profile, initialMoodId, onOpen, onPreview, onPreviewEnd, isTv }) {
  const startYou = initialMoodId || 'cosy';
  const startThem = startYou === 'thrills' ? 'cosy' : 'thrills';
  const [type, setType] = useState('movie');
  const [youMood, setYouMood] = useState(startYou);
  const [themMood, setThemMood] = useState(startThem);
  const [length, setLength] = useState('any');
  const [sort, setSort] = useState('recommended');
  const [avoid, setAvoid] = useState([]);

  const you = MOODS.find((mood) => mood.id === youMood) || MOODS[1];
  const them = MOODS.find((mood) => mood.id === themMood) || MOODS[3];

  // No profile is passed here on purpose: personal history never counts.
  const picks = useMemo(
    () => buildTogetherPicks(titles, { type, youMood: you.id, themMood: them.id, length, avoid, sort, profile }),
    [titles, type, you.id, them.id, length, avoid, sort, profile],
  );

  const sameMood = you.id === them.id;

  function toggleAvoid(genre) {
    setAvoid((current) => current.includes(genre) ? current.filter((item) => item !== genre) : [...current, genre]);
  }

  function resetFilters() {
    setLength('any');
    setSort('recommended');
    setAvoid([]);
  }

  function changeType(nextType) {
    setType(nextType);
    setLength('any');
  }

  let headline = 'Titles that match both moods';
  if (!picks.length) headline = 'No titles match these filters';
  else if (sameMood) headline = `${picks.length} ${picks.length === 1 ? 'title matches' : 'titles match'} ${you.label} for both of you`;
  else headline = `${picks.length} ${picks.length === 1 ? 'title matches' : 'titles match'} both moods`;

  return (
    <main className={styles.together}>
      <div className={styles['together-heading']}>
        <div>
          <h1>What are you both in the mood for?</h1>
        </div>
        <div className={styles.segmented} role="group" aria-label="Type">
          <button type="button" className={type === 'movie' ? styles['is-active'] : ''} aria-pressed={type === 'movie'} onClick={() => changeType('movie')}>Movie</button>
          <button type="button" className={type === 'series' ? styles['is-active'] : ''} aria-pressed={type === 'series'} onClick={() => changeType('series')}>Series</button>
        </div>
      </div>

      <div className={styles['mood-panels']}>
        <MoodPanel title="You" note="Pick one" selectedId={you.id} onSelect={setYouMood} />
        <MoodPanel title="Them" note="Pick one" selectedId={them.id} onSelect={setThemMood} />
      </div>

      <div className={filterStyles['together-filters']}>
        <div className={filterStyles['filter-line']}>
          <b className={filterStyles['filter-label']}>Sort order</b>
          <div className={filterStyles['chip-wrap']} role="group" aria-label="Sort order">
            {SORT_OPTIONS.map((option) => (
              <Chip
                key={option.id}
                active={sort === option.id}
                onClick={() => setSort(option.id)}
              >
                {option.label}
              </Chip>
            ))}
          </div>
        </div>
        <div className={filterStyles['filter-line']}>
          <b className={filterStyles['filter-label']}>Length</b>
          <div className={filterStyles['chip-wrap']} role="group" aria-label="Length">
            {LENGTH_FILTERS[type].map((option) => (
              <Chip
                key={option.id}
                active={length === option.id}
                onClick={() => setLength(option.id)}
              >
                {option.label}
              </Chip>
            ))}
          </div>
        </div>
        <div className={filterStyles['filter-line']}>
          <b className={filterStyles['filter-label']}>Not tonight</b>
          <div className={filterStyles['chip-wrap']} role="group" aria-label="Genres to avoid tonight">
            {AVOID_GENRES.map((genre) => (
              <Chip
                key={genre.id}
                tone="pink"
                active={avoid.includes(genre.id)}
                onClick={() => toggleAvoid(genre.id)}
              >
                {genre.label}
              </Chip>
            ))}
          </div>
        </div>
      </div>

      <section className={styles['together-results']} aria-labelledby="together-results-title">
        <div className={styles['results-heading']}>
          <div>
            <h2 id="together-results-title">{headline}</h2>
          </div>
        </div>

        {picks.length ? (
          <div className={styles['together-grid']} role="list">
            {picks.map((pick) => (
              <div className={styles['together-item']} role="listitem" key={pick.id}>
                <TitleCard meta={pick} moodId={you.id} onOpen={onOpen} onPreview={onPreview} onPreviewEnd={onPreviewEnd} size="large" />
              </div>
            ))}
          </div>
        ) : (
          <div className={emptyStyles['empty-state']}>
            <div className={emptyStyles['empty-orb']} aria-hidden="true" />
            <h3>Try a wider net</h3>
            <p>No {type === 'movie' ? 'movies' : 'series'} fit these moods and filters right now.</p>
            <Button onClick={resetFilters}>Reset length and genres</Button>
          </div>
        )}

        {isTv && picks.length > 0 && <p className="tv-hint">Use the arrow keys to move. Press OK to open a title in Stremio.</p>}
      </section>
    </main>
  );
}

function MoodPanel({ title, note, selectedId, onSelect }) {
  return (
    <section className={styles['mood-panel']} aria-label={`${title}'s mood`}>
      <div className={styles['mood-panel-head']}>
        <h2>{title}</h2>
        <span>{note}</span>
      </div>
      <div className={styles['mood-chips']}>
        {MOODS.map((mood) => {
          const selected = selectedId === mood.id;
          return (
            <button
              key={mood.id}
              type="button"
              className={cx(styles['mood-choice'], selected && styles['is-selected'])}
              style={selected ? { backgroundImage: mood.gradient } : undefined}
              aria-pressed={selected}
              onClick={() => onSelect(mood.id)}
            >
              {mood.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}
