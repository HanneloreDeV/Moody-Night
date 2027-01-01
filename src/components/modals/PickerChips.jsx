import styles from './PickerChips.module.css';
import { CheckIcon } from '../Icons.jsx';
import { cx } from '../../lib/cx.js';

// Grid of toggle chips used by the onboarding dialog and the tune panel.
// `options` is a list of { id, label } objects.
export default function PickerChips({
  label,
  options,
  selected,
  onToggle,
  isDisabled,
  autoFocusFirst = false,
}) {
  return (
    <div className={styles['chip-grid']} role="group" aria-label={label}>
      {options.map((option, index) => {
        const isSelected = selected.includes(option.id);
        return (
          <button
            key={option.id}
            type="button"
            className={cx(styles['picker-chip'], isSelected && styles['is-selected'])}
            aria-pressed={isSelected}
            disabled={isDisabled?.(option.id) ?? false}
            data-autofocus={autoFocusFirst && index === 0 ? 'true' : undefined}
            onClick={() => onToggle(option.id)}
          >
            {isSelected && <CheckIcon width="15" height="15" />}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
