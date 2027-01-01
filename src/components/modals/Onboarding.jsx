import { useState } from 'react';
import styles from './Onboarding.module.css';
import panel from '../ui/panel.module.css';
import Modal from '../ui/Modal.jsx';
import PickerChips from './PickerChips.jsx';
import Button from '../ui/Button.jsx';
import { LockIcon } from '../Icons.jsx';
import { GENRES, MAX_FAVOURITE_GENRES } from '../../lib/moods.js';

const GENRE_OPTIONS = GENRES.map((genre) => ({ id: genre, label: genre }));

export default function Onboarding({ onDone }) {
  const [selected, setSelected] = useState([]);
  const full = selected.length >= MAX_FAVOURITE_GENRES;

  function toggleGenre(genre) {
    setSelected((current) => (current.includes(genre)
      ? current.filter((item) => item !== genre)
      : [...current, genre]));
  }

  return (
    <Modal
      labelledBy="onboarding-title"
      className="onboarding-backdrop"
      cardClassName={styles['onboarding-card']}
    >
      <div className={styles['onboarding-art']} aria-hidden="true">
        <span className={styles['art-sun']} />
        <span className={`${styles['art-hill']} ${styles['art-hill-one']}`} />
        <span className={`${styles['art-hill']} ${styles['art-hill-two']}`} />
        <span className={`${styles['art-spark']} ${styles['art-spark-one']}`} />
        <span className={`${styles['art-spark']} ${styles['art-spark-two']}`} />
      </div>

      <div className={styles['onboarding-body']}>
        <span className="eyebrow">Welcome to moody night</span>
        <h2 id="onboarding-title">What do you love to watch?</h2>
        <p className={styles['modal-lede']}>
          Pick up to five favourite genres. They help order your mood rows and find titles you may not have seen.
          Moody night also learns from what you open.
        </p>

        <div className={panel['picker-heading']}>
          <b>Favourite genres</b>
          <span>{selected.length} of {MAX_FAVOURITE_GENRES} picked</span>
        </div>
        <PickerChips
          label="Favourite genres"
          options={GENRE_OPTIONS}
          selected={selected}
          onToggle={toggleGenre}
          isDisabled={(genre) => !selected.includes(genre) && full}
          autoFocusFirst
        />

        <div className={styles['modal-actions']}>
          <Button disabled={!selected.length} onClick={() => onDone(selected)}>
            Show my picks
          </Button>
          <Button variant="glass-dark" onClick={() => onDone([])}>
            Skip for now
          </Button>
        </div>

        <p className={styles['privacy-note']}>
          <LockIcon width="15" height="15" />
          No Stremio login is needed. Your history stays on this device.
        </p>
      </div>
    </Modal>
  );
}
