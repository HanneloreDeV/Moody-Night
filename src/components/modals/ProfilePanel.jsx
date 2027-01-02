import { useState } from 'react';
import styles from './ProfilePanel.module.css';
import panel from '../ui/panel.module.css';
import Modal from '../ui/Modal.jsx';
import PickerChips from './PickerChips.jsx';
import StremioAccount from './StremioAccount.jsx';
import Button from '../ui/Button.jsx';
import { CloseIcon } from '../Icons.jsx';
import { GENRES, MAX_FAVOURITE_GENRES, MOODS, rankMoods } from '../../lib/moods.js';

const GENRE_OPTIONS = GENRES.map((genre) => ({ id: genre, label: genre }));
const MOOD_OPTIONS = MOODS.map((mood) => ({ id: mood.id, label: mood.label }));

export default function ProfilePanel({
  profile,
  onClose,
  onSaveFavourites,
  onClearHistory,
  onClearDismissed,
  hour,
  onToggleHiddenMood,
  stremio,
}) {
  const [selected, setSelected] = useState(profile.favoriteGenres);
  const [confirmClear, setConfirmClear] = useState(false);

  const full = selected.length >= MAX_FAVOURITE_GENRES;
  const importedMoodCounts = profile.importedMoodCounts || {};
  const localMoodCounts = {};
  for (const [id, count] of Object.entries(profile.moodCounts || {})) {
    const imported = Number(importedMoodCounts[id]) || 0;
    const local = Math.max(0, (Number(count) || 0) - imported);
    if (local > 0) localMoodCounts[id] = local;
  }
  const learned = rankMoods({ ...profile, moodCounts: localMoodCounts }, hour).filter((mood) => mood.usage > 0);
  const openedCount = Object.keys(profile.opened).length;
  const clearableOpenedCount = Object.values(profile.opened || {}).filter((value) => !value?.imported).length;
  const hiddenTitles = Object.entries(profile.dismissed)
    .map(([id, value]) => ({ id, name: value.name || id, at: value.at || 0 }))
    .sort((a, b) => b.at - a.at);
  const hiddenCount = hiddenTitles.length;
  const hiddenMoods = profile.hiddenMoods || [];
  const shownMoods = MOODS.filter((mood) => !hiddenMoods.includes(mood.id)).map((mood) => mood.id);
  const unchanged = selected.length === profile.favoriteGenres.length
    && selected.every((genre) => profile.favoriteGenres.includes(genre));

  function toggleGenre(genre) {
    setSelected((current) => (current.includes(genre)
      ? current.filter((item) => item !== genre)
      : [...current, genre]));
  }

  return (
    <Modal labelledBy="profile-title" cardClassName={styles['profile-card']} onClose={onClose}>
      <div className={styles['panel-head']}>
        <div>
          <h2 id="profile-title">Tune my picks</h2>
          <p className={panel['panel-copy']}>For this device only</p>
        </div>
        <button type="button" className={styles['icon-button']} onClick={onClose} aria-label="Close tune panel">
          <CloseIcon width="20" height="20" />
        </button>
      </div>

      <div className={styles['panel-scroll']}>
        <section className={panel['panel-section']}>
          <div className={panel['picker-heading']}>
            <b>Favourite genres</b>
            <span>{selected.length} of {MAX_FAVOURITE_GENRES} picked</span>
          </div>
          <p className={panel['panel-copy']}>
            Titles with these genres get a lift in every mood row and in the featured pick.
          </p>
          <PickerChips
            label="Favourite genres"
            options={GENRE_OPTIONS}
            selected={selected}
            onToggle={toggleGenre}
            isDisabled={(genre) => !selected.includes(genre) && full}
            autoFocusFirst
          />
          <div className={panel['panel-actions']}>
            <Button size="small" disabled={unchanged} onClick={() => onSaveFavourites(selected)}>
              Save genres
            </Button>
            {!unchanged && <span className={styles['unsaved-note']}>Changes are not saved yet.</span>}
          </div>
        </section>

        <section className={panel['panel-section']}>
          <div className={panel['picker-heading']}>
            <b>Categories on your homepage</b>
            <span>{shownMoods.length} shown</span>
          </div>
          <p className={panel['panel-copy']}>Turn a mood off to hide its row from your homepage.</p>
          <PickerChips
            label="Homepage categories"
            options={MOOD_OPTIONS}
            selected={shownMoods}
            onToggle={onToggleHiddenMood}
          />
        </section>

        <section className={panel['panel-section']}>
          <div className={panel['picker-heading']}>
            <b>What Moody night learned</b>
          </div>
          {learned.length || hiddenTitles.length ? (
            <>
              {learned.length > 0 && (
                <div className={styles['learned-list']}>
                  {learned.slice(0, 5).map((mood, index) => (
                    <div className={styles['learned-item']} key={mood.id}>
                      <span className={styles['learned-rank']}>{index + 1}</span>
                      <span className={styles['learned-name']}>{mood.label}</span>
                      <span className={styles['learned-count']}>{mood.usage} {mood.usage === 1 ? 'open' : 'opens'}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className={panel['panel-copy']}>
              Nothing yet. Open a title or choose Not for me, and your rows will adapt.
            </p>
          )}
          <p className={panel['panel-copy']}>
            Learning stays on this device. Stremio sign-in adds your Stremio library and watch history on each device you sign in on.
          </p>
          <div className={panel['panel-actions']}>
            {!confirmClear ? (
              <Button
                variant="danger-ghost"
                size="small"
                onClick={() => setConfirmClear(true)}
                disabled={!clearableOpenedCount}
              >
                Clear history
              </Button>
            ) : (
              <div className={styles['confirm-row']} role="group" aria-label="Confirm clear history">
                <span>Clear opens and hidden titles?</span>
                <Button
                  variant="danger"
                  size="small"
                  onClick={() => { onClearHistory(); setConfirmClear(false); }}
                >
                  Yes, clear
                </Button>
                <Button variant="glass-dark" size="small" onClick={() => setConfirmClear(false)}>
                  Keep
                </Button>
              </div>
            )}
          </div>
        </section>

        <section className={panel['panel-section']}>
          <div className={panel['picker-heading']}>
            <b>Not for me</b>
            <span>{hiddenCount} hidden</span>
          </div>
          <p className={panel['panel-copy']}>Titles you marked Not for me stay hidden from your rows.</p>
          {hiddenTitles.length > 0 ? (
            <div className={styles['learned-list']}>
              {hiddenTitles.map((title) => (
                <div className={styles['learned-item']} key={title.id}>
                  <span className={styles['learned-name']}>{title.name}</span>
                  <span className={styles['learned-count']}>Not for me</span>
                </div>
              ))}
            </div>
          ) : (
            <p className={panel['panel-copy']}>Nothing hidden yet.</p>
          )}
          <div className={panel['panel-actions']}>
            <Button
              variant="danger-ghost"
              size="small"
              disabled={!hiddenCount}
              onClick={onClearDismissed}
            >
              Clear not for me
            </Button>
          </div>
        </section>

        <StremioAccount stremio={stremio} savedCount={Object.keys(profile.saved || {}).length} />
      </div>
    </Modal>
  );
}
