import { afterAll, expect, setSystemTime, test } from 'bun:test';
import { initial, pastWeeks, reducer, type State } from '../src/lib/store';

afterAll(() => { setSystemTime(); });
const day = (d: number, hour = 0) => new Date(2026, 10, d, hour).getTime(); // November 2026; the 16th is a Monday
const base = { ...initial(), onboarded: true, settings: { limit: 5, weekStartDay: 1, reviewDay: 6 } };

test('a review saves what Your weeks needs', () => {
  setSystemTime(day(14, 10)); // Saturday, for the week of the 16th
  let s = reducer(base, { type: 'onboard', tasks: ['a', 'b', 'c', 'd'].map((title) => ({ title, bucket: 'this_week' as const, createdAt: Date.now() })), reviewDay: 6, minutes: 1 });
  expect(pastWeeks(s)).toEqual([]);
  setSystemTime(day(18, 10));
  s = reducer(s, { type: 'toggleDone', id: s.tasks[0].id });
  s = reducer(s, { type: 'toggleDone', id: s.tasks[1].id });
  s = reducer(s, { type: 'move', id: s.tasks[2].id, bucket: 'next_week' });
  setSystemTime(day(21, 10));
  s = reducer(s, { type: 'lockWeek', moves: {}, minutes: 1, score: 50, limit: 5, mustDos: [s.tasks[3].id] });
  setSystemTime(day(28, 10));
  s = reducer(s, { type: 'lockWeek', moves: {}, minutes: 1, score: 0 });
  expect(pastWeeks(s)).toMatchObject([
    { start: day(23), score: 0, learning: false, olderScore: false, done: 0, total: 1, mustDone: 0, mustDos: 1 },
    { start: day(16), score: 50, learning: true, olderScore: false, done: 2, total: 4, movedOut: 1, mustDos: 0 },
  ]);
});

test('reviews saved by earlier versions still show, labelled as older scoring', () => {
  const events = [
    { t: day(14, 10), type: 'onboarding_done', d: { tasks: 9, thisWeek: 7 } },
    { t: day(21, 10), type: 'limit_calibrated', d: { limit: 6 } },
    { t: day(21, 10), type: 'review_done', d: { minutes: 2, score: 71, planned: 6 } },
    { t: day(28, 10), type: 'review_done', d: { minutes: 2, score: 83, planned: 5 } },
  ];
  const weeks = pastWeeks({ ...base, events } as State);
  expect(weeks).toMatchObject([
    { start: day(23), score: 83, planned: 6, learning: false, olderScore: true },
    { start: day(16), score: 71, planned: 7, learning: true, olderScore: true },
  ]);
  expect(weeks[0].done).toBeUndefined();
});
