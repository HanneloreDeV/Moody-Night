// Moods are made from genre weights. A heavier weight means the genre is a
// stronger signal for that mood. These lists drive rows, featured picks and
// Watch together.

export const GENRES = [
  'Action',
  'Adventure',
  'Animation',
  'Biography',
  'Comedy',
  'Crime',
  'Documentary',
  'Drama',
  'Family',
  'Fantasy',
  'History',
  'Horror',
  'Mystery',
  'Music',
  'Romance',
  'Sci-Fi',
  'Thriller',
  'War',
  'Western',
];

export const MOODS = [
  {
    id: 'laugh',
    label: 'Laugh',
    rowTitle: 'I need a laugh',
    description: 'Comedies and funny detours that keep things light.',
    gradient: 'linear-gradient(150deg,var(--mood-laugh-a),var(--mood-laugh-b))',
    accent: 'var(--mood-laugh-a)',
    genres: { Comedy: 3, Crime: 1, Adventure: 1, Romance: 1, Family: 1 },
  },
  {
    id: 'cosy',
    label: 'Cosy',
    rowTitle: 'Cosy night in',
    description: 'Warm, gentle stories for a slow evening.',
    gradient: 'linear-gradient(150deg,var(--mood-cosy-a),var(--mood-cosy-b))',
    accent: 'var(--mood-cosy-a)',
    genres: { Family: 3, Animation: 2, Comedy: 2, Romance: 1, Fantasy: 1, Adventure: 1 },
  },
  {
    id: 'romantic',
    label: 'Romantic',
    rowTitle: 'A little romance',
    description: 'Love stories, slow burns and happy accidents.',
    gradient: 'linear-gradient(150deg,var(--mood-romantic-a),var(--mood-romantic-b))',
    accent: 'var(--mood-romantic-a)',
    genres: { Romance: 3, Drama: 2, Comedy: 1, Music: 1 },
  },
  {
    id: 'thrills',
    label: 'Thrills',
    rowTitle: 'Keep me on edge',
    description: 'Tense chases, clever crimes and one more twist.',
    gradient: 'linear-gradient(150deg,var(--mood-thrills-a),var(--mood-thrills-b))',
    accent: 'var(--mood-thrills-a)',
    genres: { Thriller: 3, Action: 2, Crime: 2, Mystery: 2, Adventure: 1 },
  },
  {
    id: 'scare',
    label: 'Scare me',
    rowTitle: 'Scare me silly',
    description: 'Haunted houses, dark woods and things that should stay hidden.',
    gradient: 'linear-gradient(150deg,var(--mood-scare-a),var(--mood-scare-b))',
    accent: 'var(--mood-scare-a)',
    genres: { Horror: 3, Thriller: 2, Mystery: 2, Fantasy: 1 },
  },
  {
    id: 'think',
    label: 'Think',
    rowTitle: 'Give me something to think about',
    description: 'Smart mysteries, big ideas and stories that stay with you.',
    gradient: 'linear-gradient(150deg,var(--mood-think-a),var(--mood-think-b))',
    accent: 'var(--mood-think-a)',
    genres: { Mystery: 3, 'Sci-Fi': 2, Drama: 2, Biography: 1, History: 1, Crime: 1 },
  },
  {
    id: 'cry',
    label: 'Cry',
    rowTitle: 'Cry me a river',
    description: 'Moving dramas and stories with a good happy cry.',
    gradient: 'linear-gradient(150deg,var(--mood-cry-a),var(--mood-cry-b))',
    accent: 'var(--mood-cry-a)',
    genres: { Drama: 3, Romance: 2, War: 2, History: 1, Family: 1, Biography: 1 },
  },
  {
    id: 'escape',
    label: 'Escape',
    rowTitle: 'Take me somewhere else',
    description: 'Big adventures, far-off worlds and a little magic.',
    gradient: 'linear-gradient(150deg,var(--mood-escape-a),var(--mood-escape-b))',
    accent: 'var(--mood-escape-a)',
    genres: { Adventure: 3, Fantasy: 2, 'Sci-Fi': 2, Animation: 2, Action: 1, Family: 1 },
  },
];

export const MOOD_BY_ID = Object.fromEntries(MOODS.map((mood) => [mood.id, mood]));

export const AVOID_GENRES = [
  { id: 'Horror', label: 'Horror' },
  { id: 'Romance', label: 'Romance' },
  { id: 'Animation', label: 'Animation' },
  { id: 'War', label: 'War' },
  { id: 'Documentary', label: 'Documentary' },
  { id: 'Music', label: 'Musical' },
];

export const MAX_FAVOURITE_GENRES = 5;

export function genresOf(meta) {
  return Array.isArray(meta?.genres) ? meta.genres : [];
}

export function matchesMood(meta, mood) {
  if (!mood) return false;
  return genresOf(meta).some((genre) => mood.genres[genre]);
}

export function moodFit(meta, mood) {
  if (!mood) return 0;
  let matched = 0;
  for (const genre of genresOf(meta)) matched += mood.genres[genre] || 0;
  return Math.min(1, matched / 4);
}

export function moodAffinity(mood, favouriteGenres = []) {
  if (!favouriteGenres.length) return 0;
  let total = 0;
  for (const genre of favouriteGenres) total += mood.genres[genre] || 0;
  return total / 3;
}

// Cosy gets a lift late in the evening. Evening starts at 18:00; late starts at 21:00.
export function timeBoost(moodId, hour) {
  if (moodId !== 'cosy') return 0;
  if (hour >= 21 || hour < 1) return 4.5;
  if (hour >= 18) return 1.5;
  return 0;
}

const DEFAULT_ORDER = ['laugh', 'cosy', 'romantic', 'thrills', 'scare', 'think', 'cry', 'escape'];

export function rankMoods(profile, hour = new Date().getHours()) {
  const counts = profile?.moodCounts || {};
  const favourites = profile?.favouriteGenres || profile?.favoriteGenres || [];
  return MOODS.map((mood) => {
    const usage = Number(counts[mood.id]) || 0;
    const affinity = moodAffinity(mood, favourites);
    const boost = timeBoost(mood.id, hour);
    // With no history and no favourites, Cosy is the gentle starting point.
    const starter = usage === 0 && favourites.length === 0 && !boost && mood.id === 'cosy' ? 0.4 : 0;
    return {
      mood,
      usage,
      affinity,
      boost,
      score: usage * 6 + affinity * 0.9 + boost + starter,
    };
  }).sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return DEFAULT_ORDER.indexOf(a.mood.id) - DEFAULT_ORDER.indexOf(b.mood.id);
  }).map(({ mood, usage, affinity, boost, score }) => ({ ...mood, usage, affinity, boost, orderScore: score }));
}

export function primaryMood(profile, hour = new Date().getHours()) {
  const counts = profile?.moodCounts || {};
  const usage = MOODS.map((mood) => Number(counts[mood.id]) || 0);
  const max = Math.max(...usage);
  if (max > 0) {
    const tied = MOODS.filter((mood) => (Number(counts[mood.id]) || 0) === max);
    if (tied.length === 1) return tied[0];
    const order = rankMoods(profile, hour).map((mood) => mood.id);
    return tied.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))[0];
  }
  return rankMoods(profile, hour)[0];
}
