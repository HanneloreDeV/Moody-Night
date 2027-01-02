import MoodRow from './MoodRow.jsx';
import Button from './ui/Button.jsx';
import rowStyles from './MoodRow.module.css';
import emptyStyles from './ui/empty.module.css';

const CONTINUE_MOOD = { id: 'continue', label: 'Continue watching', rowTitle: 'Continue watching' };
const SAVED_MOOD = { id: 'saved-list', label: 'Saved on Stremio', rowTitle: '' };

export default function HomeRows({ rows, continueWatching = [], savedTitles = [], onOpen, onPreview, onPreviewEnd, onTune }) {
  return (
    <div className={rowStyles['mood-rows']}>
      {continueWatching.length > 0 && (
        <MoodRow
          key="continue-watching"
          row={{ mood: CONTINUE_MOOD, items: continueWatching }}
          onOpen={onOpen}
          onPreview={onPreview}
          onPreviewEnd={onPreviewEnd}
        />
      )}
      {rows.map((row) => (
        <MoodRow
          key={row.mood.id}
          row={row}
          onOpen={onOpen}
          onPreview={onPreview}
          onPreviewEnd={onPreviewEnd}
        />
      ))}
      {!rows.length && (
        <div className={emptyStyles['empty-state']}>
          <h3>Nothing left to show in this view</h3>
          <Button onClick={onTune}>Tune my picks</Button>
        </div>
      )}
    </div>
  );
}
