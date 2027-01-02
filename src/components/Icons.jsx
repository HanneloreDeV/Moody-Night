import {
  FaArrowUpRightFromSquare,
  FaBookmark,
  FaCheck,
  FaChromecast,
  FaFilm,
  FaLock,
  FaRegBookmark,
  FaRegThumbsDown,
  FaRotateLeft,
  FaSliders,
  FaStar,
  FaTv,
  FaXmark,
} from 'react-icons/fa6';
import { LuInfo } from 'react-icons/lu';

// Thin wrapper around react-icons so existing width/height props keep working.
// react-icons takes a single `size` prop instead of separate width and height.
function icon(Base) {
  return function Icon({ width, height, size, ...props }) {
    return (
      <Base
        size={size ?? width ?? height}
        aria-hidden="true"
        focusable="false"
        {...props}
      />
    );
  };
}

export const ExternalIcon = icon(FaArrowUpRightFromSquare);
export const InfoIcon = icon(LuInfo);
export const ThumbsDownIcon = icon(FaRegThumbsDown);
export const SlidersIcon = icon(FaSliders);
export const StarIcon = icon(FaStar);
export const MovieIcon = icon(FaFilm);
export const SeriesIcon = icon(FaTv);
export const CloseIcon = icon(FaXmark);
export const CheckIcon = icon(FaCheck);
export const CastIcon = icon(FaChromecast);
export const LockIcon = icon(FaLock);
export const UndoIcon = icon(FaRotateLeft);

export function TypeIcon({ type, ...props }) {
  return type === 'series' ? <SeriesIcon {...props} /> : <MovieIcon {...props} />;
}

const IconBookmark = icon(FaRegBookmark);
const IconBookmarkFilled = icon(FaBookmark);

export function BookmarkIcon({ filled = false, ...props }) {
  return filled ? <IconBookmarkFilled {...props} /> : <IconBookmark {...props} />;
}

export function LogoMark(props) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false" {...props}>
      <defs>
        <linearGradient id="ticket-fill" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--logo-top)" />
          <stop offset="1" stopColor="var(--logo-bottom)" />
        </linearGradient>
        <mask id="ticket-cut" maskUnits="userSpaceOnUse" x="0" y="0" width="32" height="32">
          <rect width="32" height="32" fill="var(--black)" />
          <rect x="2.5" y="8.5" width="27" height="15" rx="3" fill="var(--white)" />
          <circle cx="2.5" cy="16" r="2.5" fill="var(--black)" />
          <circle cx="29.5" cy="16" r="2.5" fill="var(--black)" />
        </mask>
        <mask id="ticket-moon-cut" maskUnits="userSpaceOnUse" x="0" y="0" width="32" height="32">
          <rect width="32" height="32" fill="var(--black)" />
          <circle cx="10.5" cy="16" r="4.25" fill="var(--white)" />
          <circle cx="12.3" cy="14.4" r="3.7" fill="var(--black)" />
        </mask>
      </defs>
      <rect x="2.5" y="8.5" width="27" height="15" rx="3" fill="url(#ticket-fill)" mask="url(#ticket-cut)" />
      <path d="M19.5 10v12" stroke="var(--logo-ink)" strokeWidth="1" strokeDasharray="1.5 1.5" strokeLinecap="round" />
      <circle cx="10.5" cy="16" r="4.25" fill="var(--logo-ink)" mask="url(#ticket-moon-cut)" />
      <rect x="22" y="12.2" width="5" height="1.3" rx="0.65" fill="var(--logo-ink)" />
      <rect x="22" y="15.35" width="3.5" height="1.3" rx="0.65" fill="var(--logo-ink)" />
      <rect x="22" y="18.5" width="5" height="1.3" rx="0.65" fill="var(--logo-ink)" />
    </svg>
  );
}
