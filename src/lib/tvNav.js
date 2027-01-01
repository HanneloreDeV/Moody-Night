
const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function isVisible(element) {
  if (!element || element.disabled) return false;
  if (element.closest('[hidden], [aria-hidden="true"]')) return false;
  const style = window.getComputedStyle(element);
  if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
  const rect = element.getBoundingClientRect();
  return rect.width > 2 && rect.height > 2;
}

export function getFocusable(root = document) {
  const scope = root.querySelector?.('.modal-backdrop:not([hidden])') || root;
  return [...scope.querySelectorAll(FOCUSABLE)].filter(isVisible);
}

function center(rect) {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

function findNext(current, candidates, direction) {
  const from = current.getBoundingClientRect();
  const fromCenter = center(from);
  let best = null;
  let bestScore = Infinity;

  for (const candidate of candidates) {
    if (candidate === current) continue;
    const rect = candidate.getBoundingClientRect();
    const to = center(rect);
    const dx = to.x - fromCenter.x;
    const dy = to.y - fromCenter.y;
    let primary;
    let overlapBonus = 0;

    if (direction === 'right' || direction === 'left') {
      if (direction === 'right' ? dx < 6 : dx > -6) continue;
      const overlap = Math.min(from.bottom, rect.bottom) - Math.max(from.top, rect.top);
      if (overlap > Math.min(from.height, rect.height) * 0.25) overlapBonus = -240;
      primary = Math.max(0, direction === 'right' ? rect.left - from.right : from.left - rect.right);
    } else {
      if (direction === 'down' ? dy < 6 : dy > -6) continue;
      const overlap = Math.min(from.right, rect.right) - Math.max(from.left, rect.left);
      if (overlap > Math.min(from.width, rect.width) * 0.25) overlapBonus = -160;
      primary = Math.max(0, direction === 'down' ? rect.top - from.bottom : from.top - rect.bottom);
    }

    const score = primary + Math.abs(dx) * 1.35 + Math.abs(dy) * 1.35 + overlapBonus;
    if (score < bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  return best;
}

export function installTvNavigation() {
  function onKeyDown(event) {
    const tag = event.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || event.altKey || event.ctrlKey || event.metaKey) return;
    const keyMap = {
      ArrowRight: 'right',
      ArrowLeft: 'left',
      ArrowDown: 'down',
      ArrowUp: 'up',
    };
    const direction = keyMap[event.key];
    if (!direction) return;

    const candidates = getFocusable(document);
    if (!candidates.length) return;
    const active = document.activeElement;
    let current = candidates.includes(active) ? active : null;
    if (!current) {
      event.preventDefault();
      candidates[0].focus();
      return;
    }
    const next = findNext(current, candidates, direction);
    if (next) {
      event.preventDefault();
      next.focus();
    }
  }
  window.addEventListener('keydown', onKeyDown, true);
  return () => window.removeEventListener('keydown', onKeyDown, true);
}
