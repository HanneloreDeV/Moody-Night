import MoodRow from './MoodRow.jsx';
import Button from './ui/Button.jsx';
import rowStyles from './MoodRow.module.css';
import emptyStyles from './ui/empty.module.css';

export default function HomeRows({ rows, onOpen, onPreview, onPreviewEnd, onTune }) {
  return (
    <div className={rowStyles['mood-rows']}>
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
