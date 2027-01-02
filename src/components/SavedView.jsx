import styles from './BrowseView.module.css';
import rowStyles from './MoodRow.module.css';
import emptyStyles from './ui/empty.module.css';
import { TitleCard } from './MoodRow.jsx';
import Button from './ui/Button.jsx';

function SavedSection({ title, items, onOpen, onPreview, onPreviewEnd }) {
  if (!items.length) return null;
  return (
    <section className={styles['saved-section']} aria-labelledby={`saved-${title.replace(/\s+/g, '-').toLowerCase()}`}>
      <h2 id={`saved-${title.replace(/\s+/g, '-').toLowerCase()}`} className={styles['saved-heading']}>{title}</h2>
      <div className={rowStyles['row-scroller']} role="list">
        {items.map((meta) => (
          <div className={rowStyles['row-item']} role="listitem" key={meta.id}>
            <TitleCard
              meta={meta}
              moodId={undefined}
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

export default function SavedView({
  titles,
  watchedTitles = [],
  onOpen,
  onPreview,
  onPreviewEnd,
  stremioConnected = false,
  onTune,
}) {
  if (!stremioConnected) {
    return (
      <div className={emptyStyles['empty-state']}>
        <h3>Sign in to Stremio to see your saved titles</h3>
        <p>Your saved movies and series stay in your Stremio library. Sign in and press Sync now to load them here.</p>
        {onTune && <Button onClick={onTune}>Tune my picks</Button>}
      </div>
    );
  }

  const watchedIds = new Set((watchedTitles || []).map((meta) => meta.id));
  const movies = titles.filter((meta) => meta.type !== 'series' && !watchedIds.has(meta.id));
  const series = titles.filter((meta) => meta.type === 'series' && !watchedIds.has(meta.id));

  if (!titles.length) {
    return (
      <div className={emptyStyles['empty-state']}>
        <h3>Nothing saved yet</h3>
        <p>Open a title and press Save for later. It shows here and in your Stremio library.</p>
      </div>
    );
  }

  return (
    <div className={styles['saved-page']}>
      <SavedSection title="Movies you might be in the mood for" items={movies} onOpen={onOpen} onPreview={onPreview} onPreviewEnd={onPreviewEnd} />
      <SavedSection title="Series you might be in the mood for" items={series} onOpen={onOpen} onPreview={onPreview} onPreviewEnd={onPreviewEnd} />
      {watchedTitles.length > 0 && (
        <section className={styles['saved-section']} aria-labelledby="saved-watch-again">
          <h2 id="saved-watch-again" className={styles['saved-heading']}>Watch again</h2>
          <div className={rowStyles['row-scroller']} role="list">
            {watchedTitles.map((item) => (
              <div className={rowStyles['row-item']} role="listitem" key={item.id}>
                <TitleCard
                  meta={item}
                  moodId={undefined}
                  onOpen={onOpen}
                  onPreview={onPreview}
                  onPreviewEnd={onPreviewEnd}
                  watched={true}
                />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
