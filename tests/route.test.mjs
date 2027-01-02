import test from 'node:test';
import assert from 'node:assert/strict';
import { detailHref, matchRoute, viewHref } from '../src/lib/route.js';

test('detail URLs retain their originating view when reloaded', () => {
  const movie = { id: 'tt0133093', type: 'movie', name: 'The Matrix' };
  const href = detailHref(movie, 'movies');

  assert.equal(href, '#/movie/the-matrix?from=movies');
  assert.deepEqual(matchRoute(href), {
    name: 'movie',
    view: 'movies',
    page: 'detail',
    type: 'movie',
    slug: 'the-matrix',
  });
});

test('series detail URLs keep the series view without changing the route shape', () => {
  const href = detailHref({ type: 'series', name: 'The Good Place' }, 'series');

  assert.equal(href, '#/series/the-good-place?from=series');
  assert.equal(matchRoute(href).view, 'series');
  assert.equal(matchRoute(href).type, 'series');
});

test('legacy detail URLs default to Home and invalid origins are ignored', () => {
  assert.equal(matchRoute('#/movie/the-matrix').view, 'home');
  assert.equal(matchRoute('#/movie/the-matrix?from=unknown').view, 'home');
  assert.equal(matchRoute('#/movie/the-matrix?from=saved').view, 'saved');
});

test('view URLs continue to resolve through the route table', () => {
  assert.equal(viewHref('movies'), '#/movies');
  assert.equal(matchRoute('#/movies').page, 'browse');
  assert.equal(matchRoute('#/').view, 'home');
});
