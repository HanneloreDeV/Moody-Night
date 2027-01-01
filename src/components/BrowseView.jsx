import styles from './BrowseView.module.css';
import { TitleCard } from './MoodRow.jsx';
import BrowseFilters from './BrowseFilters.jsx';
import Button from './ui/Button.jsx';
import emptyStyles from './ui/empty.module.css';

export default function BrowseView({ type, filters, titles, visibleTitles, moodFor, onOpen, onPreview, onPreviewEnd }) {
  return (
    <>
      <BrowseFilters
        type={type}
        category={filters.category}
        sort={filters.sort}
        seasons={filters.seasons}
        length={filters.length}
        avoid={filters.avoid}
        onCategory={filters.setCategory}
        onSort={filters.setSort}
        onSeasons={filters.setSeasons}
        onLength={filters.setLength}
        onAvoid={filters.setAvoid}
        onReset={filters.reset}
      />

      <section className={styles['browse-results']} aria-label={type === 'series' ? 'Series results' : 'Movie results'}>
        {titles.length > 0 ? (
          <>
            <p className={styles['browse-count']}>
              {titles.length} {type === 'series' ? 'series' : titles.length === 1 ? 'movie' : 'movies'}
            </p>
            <div className={styles['browse-grid']} role="list">
              {visibleTitles.map((meta) => (
                <div className={styles['browse-item']} role="listitem" key={meta.id}>
                  <TitleCard
                    meta={meta}
                    moodId={moodFor(meta)}
                    onOpen={onOpen}
                    onPreview={onPreview}
                    onPreviewEnd={onPreviewEnd}
                    className={styles['browse-card']}
                  />
                </div>
              ))}
            </div>
            {visibleTitles.length < titles.length && (
              <div className={styles['browse-more']}>
                <Button onClick={filters.loadMore}>
                  Load more
                </Button>
                <span>{visibleTitles.length} of {titles.length} shown</span>
              </div>
            )}
          </>
        ) : (
          <div className={emptyStyles['empty-state']}>
            <h3>No titles match these filters</h3>
            <Button onClick={filters.reset}>Reset filters</Button>
          </div>
        )}
      </section>
    </>
  );
}
