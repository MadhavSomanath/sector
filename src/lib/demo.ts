import { addDays, DAY, weekStartOf } from './dates';
import type { Bucket, State, Task } from './store';

/** The task the example asks people to squeeze into a full week. */
export const URGENT_ID = 'demo-urgent';

const DONE = ['Plan mom’s birthday dinner', 'Reply to Priya about the venue', 'Draft Q1 roadmap one-pager', 'Book dentist', 'Send client invoice', 'Fix bike brakes', 'Order a new desk lamp', 'Write a thank-you note to Sam'];
const REST: Array<[string, Bucket, number]> = [
  ['Organize tax documents', 'this_week', 34], ['Pay the electricity bill', 'this_week', 12],
  ['Prep slides for Monday', 'next_week', 5], ['Cancel unused gym membership', 'next_week', 21], ['Renew passport photos', 'next_week', 16],
  ['Research standing desks', 'next_month', 41], ['Learn Spanish basics', 'on_hold', 94], ['Start a podcast', 'parked', 200],
];

/** A full week with its review ready, whatever day it's opened. Sample data only: it's never saved. */
export function demoState(now = Date.now()): State {
  const today = new Date(now).getDay();
  // Thursday to Sunday: today is review day. Monday to Wednesday: last week's Saturday review is still open.
  const lateInWeek = today === 0 || today >= 4;
  const planWeekStart = lateInWeek ? weekStartOf(now, 1) : addDays(weekStartOf(now, 1), -7);
  const weekLockedAt = addDays(planWeekStart, -2) + 10 * 3_600_000;
  const task = (id: string, title: string, bucket: Bucket, age: number): Task => ({ id, title, bucket, createdAt: now - age * DAY, movedAt: weekLockedAt });
  const done = DONE.map((title, i): Task => ({ ...task(`done-${i}`, title, 'done', 8 + i), completedAt: addDays(planWeekStart, i % 3) + 9 * 3_600_000 }));
  const rest = REST.map(([title, bucket, age], i) => task(`rest-${i}`, title, bucket, age));
  // Three earlier weeks for Your weeks, oldest first. `sample` keeps the guide from taking them for the visitor's own review.
  const past = [
    { done: 8, total: 13, score: 62, learning: true },
    { done: 6, total: 10, score: 60, movedOut: 2, mustDone: 1, mustDos: 3 },
    { done: 8, total: 10, score: 80, mustDone: 2, mustDos: 3 },
  ].map((d, i) => ({ t: addDays(weekLockedAt, (i - 2) * 7), type: 'review_done', d: { ...d, week: addDays(planWeekStart, (i - 3) * 7), savedPlan: true, sample: true } }));
  return {
    version: 2, onboarded: true, calibrating: false,
    tasks: [...done, ...rest, task(URGENT_ID, 'Call the client back', 'inbox', 0)],
    settings: { limit: 10, weekStartDay: 1, reviewDay: lateInWeek ? today : 6 },
    planWeekStart, weekLockedAt, limitRaises: 0, events: past,
    // Two must-dos are done, and the bill is still open.
    mustDos: ['done-2', 'done-4', 'rest-1'],
    plan: [...done, ...rest.filter((t) => t.bucket === 'this_week')].map((t) => t.id),
  };
}
