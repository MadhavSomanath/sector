import { afterAll, expect, setSystemTime, test } from 'bun:test';
import { initial, mustDone, reducer, type State } from '../src/lib/store';

afterAll(() => { setSystemTime(); });
const at = (day: number, hour = 12) => setSystemTime(new Date(2026, 11, day, hour));
const lock = (s: State, mustDos?: string[]) => reducer(s, { type: 'lockWeek', moves: {}, minutes: 1, score: 0, limit: 5, mustDos });
const score = (s: State) => [mustDone(s).length, s.mustDos?.length ?? 0];

test('must-dos can change until the week starts, then stay fixed until the next review', () => {
  at(5); // Saturday review for the week of 7 December
  let s = reducer(initial(), { type: 'onboard', tasks: ['a', 'b', 'c', 'd', 'e'].map((title) => ({ title, bucket: 'this_week' as const, createdAt: Date.now() })), reviewDay: 6, minutes: 1 });
  const [a, b, c, d] = s.tasks.map((t) => t.id);
  expect(score(s)).toEqual([0, 0]);

  s = lock(s, [a, b, c, d]);
  expect(s.mustDos).toEqual([a, b, c]); // never more than 3

  at(6);
  s = reducer(s, { type: 'move', id: c, bucket: 'next_week' }); // the week hasn't started: no penalty
  expect(score(s)).toEqual([0, 2]);

  at(9);
  s = reducer(s, { type: 'toggleDone', id: a });
  s = reducer(s, { type: 'move', id: b, bucket: 'next_week' }); // moved out mid-week: still counts, as not done
  expect(score(s)).toEqual([1, 2]);

  at(12);
  s = lock(s);
  expect(s.events.at(-1)!.d).toMatchObject({ mustDone: 1, mustDos: 2 });
  expect(score(s)).toEqual([0, 0]);
});

test('weeks saved before must-dos existed still work', () => {
  at(9);
  const { mustDos: _, plan: __, ...old } = initial();
  const s = reducer(old as State, { type: 'add', id: 'x', title: 'x', bucket: 'this_week' });
  expect(score(s)).toEqual([0, 0]);
  expect(score(lock(s, ['x']))).toEqual([0, 1]);
});
