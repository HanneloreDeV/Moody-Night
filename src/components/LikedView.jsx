import styles from './BrowseView.module.css';
import rowStyles from './MoodRow.module.css';
import emptyStyles from './ui/empty.module.css';
import { TitleCard } from './MoodRow.jsx';
import Button from './ui/Button.jsx';

function LikedSection({ title, items, onOpen, onPreview, onPreviewEnd }) {
  if (!items.length) return null;
  return (
    <section className={styles['saved-section']} aria-labelledby={`liked-${title.replace(/\s+/g, '-').toLowerCase()}`}>
      <h2 id={`liked-${title.replace(/\s+/g, '-').toLowerCase()}`} className={styles['saved-heading']}>{title}</h2>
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

export default function LikedView({ titles, onOpen, onPreview, onPreviewEnd, onTune }) {
  const movies = (titles || []).filter((meta) => meta.type !== 'series');
  const series = (titles || []).filter((meta) => meta.type === 'series');

  if (!titles || !titles.length) {
    return (
      <div className={emptyStyles['empty-state']}>
        <h3>Nothing liked yet</h3>
        <p>Open a title and like it. It shows here.</p>
        {onTune && <Button onClick={onTune}>Tune my picks</Button>}
      </div>
    );
  }

  return (
    <div className={styles['saved-page']}>
      <LikedSection title="Movies you liked" items={movies} onOpen={onOpen} onPreview={onPreview} onPreviewEnd={onPreviewEnd} />
      <LikedSection title="Series you liked" items={series} onOpen={onOpen} onPreview={onPreview} onPreviewEnd={onPreviewEnd} />
    </div>
  );
}
