import { afterAll, expect, setSystemTime, test } from 'bun:test';
import { initial, reducer, reviewDate, reviewDue, shortLearningWeek, type State } from '../src/lib/store';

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
