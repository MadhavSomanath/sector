import { afterAll, expect, setSystemTime, test } from 'bun:test';
import { initial, reducer, plannedDone, reviewDate, reviewDue, scoredCount, shortLearningWeek, weekCount, type State } from '../src/lib/store';

afterAll(() => { setSystemTime(); });

const at = (day: number, hour: number) => setSystemTime(new Date(2026, 11, day, hour));
const setUp = (day: number, reviewDay: number, weekStartDay = 1): State => {
  at(day, 9);
  const s = reducer(initial(), { type: 'settings', patch: { weekStartDay } });
  return reducer(s, { type: 'onboard', tasks: [{ title: 'a', bucket: 'this_week', createdAt: Date.now() }], reviewDay, minutes: 1 });
};
const finishReview = (s: State) =>
  reducer(s, { type: 'lockWeek', moves: {}, minutes: 1, score: 0, limit: s.calibrating && !shortLearningWeek(s) ? 5 : undefined });

test('the review opens every week on the chosen day, for every setup day, review day and week start', () => {
  for (const weekStart of [0, 1]) for (let day = 7; day <= 13; day++) for (let reviewDay = 0; reviewDay < 7; reviewDay++) {
    let s = setUp(day, reviewDay, weekStart);
    const opened: number[] = [];
    for (let d = day; d < day + 42; d++) {
      at(d, 12);
      if (!reviewDue(s)) continue;
      opened.push(d);
      expect(new Date().getDay()).toBe(reviewDay);
      s = finishReview(s);
      expect(reviewDue(s)).toBe(false);
    }
    expect(opened.length).toBeGreaterThanOrEqual(5);
    for (let i = 1; i < opened.length; i++) expect(opened[i] - opened[i - 1]).toBe(7);
    expect(s.calibrating).toBe(false);
  }
});

test('the review stays locked until review day', () => {
  const s = setUp(7, 6);
  at(11, 23);
  expect(reviewDue(s)).toBe(false);
  at(12, 0);
  expect(reviewDue(s)).toBe(true);
});

test('a mid-week setup gets one more learning week before a limit', () => {
  let s = setUp(9, 6); // Wednesday, review Saturday
  expect(shortLearningWeek(s)).toBe(true);
  at(12, 12);
  s = finishReview(s);
  expect(s.calibrating).toBe(true);
  expect(shortLearningWeek(s)).toBe(false);
  expect(new Date(reviewDate(s)).getDate()).toBe(19);
  expect(shortLearningWeek(setUp(7, 6))).toBe(false); // Monday setup is a full week
});

test('moving planned tasks out after the week starts does not raise the score', () => {
  at(5, 12); // Saturday, planning the week of 7 December
  let s = reducer(initial(), { type: 'onboard', tasks: Array.from({ length: 10 }, (_, i) => ({ title: `t${i}`, bucket: 'this_week' as const, createdAt: Date.now() })), reviewDay: 6, minutes: 1 });
  const ids = s.tasks.map((t) => t.id);
  const score = () => [plannedDone(s).length, scoredCount(s)];

  at(6, 12); // still planning: changing your mind is free
  s = reducer(s, { type: 'move', id: ids[9], bucket: 'next_week' });
  expect(score()).toEqual([0, 9]);

  at(9, 12);
  for (const id of ids.slice(0, 5)) s = reducer(s, { type: 'toggleDone', id });
  s = reducer(s, { type: 'move', id: ids[5], bucket: 'next_week' });
  s = reducer(s, { type: 'move', id: ids[6], bucket: 'trash' });
  expect(score()).toEqual([5, 9]);
  expect(weekCount(s)).toBe(7); // the limit still gets the places back

  s = reducer(s, { type: 'move', id: ids[5], bucket: 'this_week' }); // brought back: not counted twice
  expect(score()).toEqual([5, 9]);

  s = reducer(s, { type: 'add', title: 'typo', bucket: 'this_week', id: 'x' }); // added later and removed: no penalty
  s = reducer(s, { type: 'move', id: 'x', bucket: 'trash' });
  expect(score()).toEqual([5, 9]);

  at(12, 12);
  s = reducer(s, { type: 'lockWeek', moves: {}, minutes: 1, score: 56, limit: 6 });
  expect(score()).toEqual([0, 3]); // a new week starts clean
});
