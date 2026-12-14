import { afterAll, expect, setSystemTime, test } from 'bun:test';
import { demoState, URGENT_ID } from '../src/lib/demo';
import { inBucket, isFull, openThisWeek, plannedDone, reducer, reviewDue, scoredCount, weekFinished, winAt } from '../src/lib/store';

afterAll(() => { setSystemTime(); });

test('the example week is full and ready to review on any day and at any hour', () => {
  for (let day = 7; day <= 13; day++) for (const hour of [0, 9, 23]) {
    setSystemTime(new Date(2026, 11, day, hour, 30));
    let s = demoState();
    expect(isFull(s)).toBe(true);
    expect(weekFinished(s)).toBe(false);
    expect(reviewDue(s)).toBe(true);
    for (const t of inBucket(s, 'done')) expect(t.completedAt!).toBeLessThan(Date.now());

    s = reducer(s, { type: 'swap', outId: openThisWeek(s)[0].id, to: 'next_week', inId: URGENT_ID });
    expect(plannedDone(s).length).toBeGreaterThanOrEqual(winAt(scoredCount(s)));
    s = reducer(s, { type: 'lockWeek', moves: {}, minutes: 1, score: 73 });
    expect(reviewDue(s)).toBe(false);
  }
});
