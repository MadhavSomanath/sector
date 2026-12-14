import { createContext, useContext, useEffect, useReducer, useState, type Dispatch, type ReactNode } from 'react';
import { addDays, DAY, planningWeekStart, reviewDateFor, startOfDay, weekStartOf } from './dates';
import { demoState } from './demo';

export type Bucket = 'inbox' | 'this_week' | 'next_week' | 'this_month' | 'next_month' | 'on_hold' | 'parked' | 'trash' | 'done';
export type MoveTarget = Exclude<Bucket, 'inbox' | 'done'>;

export interface Task {
  id: string;
  title: string;
  bucket: Bucket;
  createdAt: number;
  movedAt: number;
  completedAt?: number;
  /** Pulled in after every planned task was done: doesn't count against the limit or the score. */
  bonus?: boolean;
}

export interface Settings {
  limit: number;
  /** 0 = Sunday … 6 = Saturday */
  weekStartDay: number;
  reviewDay: number;
}

export interface TestEvent { t: number; type: string; d?: Record<string, unknown> }

export interface State {
  version: 2;
  onboarded: boolean;
  /** Learning week: no hard limit until the review of the first full week suggests one from what got done. */
  calibrating: boolean;
  tasks: Task[];
  settings: Settings;
  /** Start of the week the This Week bucket is planned for. */
  planWeekStart: number;
  /** When the current week was locked in (onboarding or review). Done tasks after this count toward the week. */
  weekLockedAt: number;
  /** Ids planned when the week began. Moving one out later still counts in the score. Missing in data saved before this existed. */
  plan?: string[];
  /** Up to 3 ids picked in the review. Fixed once the week starts, like the plan. */
  mustDos?: string[];
  limitRaises: number;
  events: TestEvent[];
}

export interface Incoming { taskId: string }

export type Action =
  | { type: 'reset' }
  | { type: 'onboard'; tasks: Array<{ title: string; bucket: Bucket; createdAt: number }>; reviewDay: number; minutes: number }
  | { type: 'add'; title: string; bucket: Bucket; id: string }
  | { type: 'move'; id: string; bucket: Bucket; bonus?: boolean }
  | { type: 'rename'; id: string; title: string }
  | { type: 'toggleDone'; id: string }
  | { type: 'swap'; outId: string; to: MoveTarget; inId: string }
  | { type: 'raiseLimit'; inId: string }
  | { type: 'settings'; patch: Partial<Settings> }
  | { type: 'note'; event: string }
  | { type: 'lockWeek'; moves: Record<string, Bucket>; minutes: number; score: number; limit?: number; mustDos?: string[] };

const KEY = 'sector-proto-v1';
export const DEFAULT_SETTINGS: Settings = { limit: 20, weekStartDay: 1, reviewDay: 6 };
export const MIN_LIMIT = 3;
export const MAX_LIMIT = 60;
export const MAX_MUST = 3;
/** Tasks to finish for a win week: 80%, rounded down (at least 1). */
export const winAt = (planned: number) => Math.max(1, Math.floor(planned * 0.8));
export const suggestLimit = (done: number) => Math.min(MAX_LIMIT, Math.max(MIN_LIMIT, Math.floor(done / 0.8)));

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export function initial(): State {
  const now = Date.now();
  return {
    version: 2, onboarded: false, calibrating: true, tasks: [], settings: DEFAULT_SETTINGS,
    planWeekStart: planningWeekStart(now, DEFAULT_SETTINGS.weekStartDay),
    weekLockedAt: now, limitRaises: 0, events: [],
  };
}

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as Omit<State, 'version' | 'calibrating'> & { version: number; calibrating?: boolean };
      if (s.version === 2) return s as State;
      if (s.version === 1) return { ...s, version: 2, calibrating: false };
    }
  } catch { /* storage blocked or corrupt: start fresh */ }
  return initial();
}

export function reducer(s: State, a: Action): State {
  const n = update(s, a);
  // The plan can change freely until the week starts, then it's saved.
  const planning = a.type === 'onboard' || a.type === 'lockWeek' || Date.now() < n.planWeekStart;
  if (!planning) return n;
  const plan = [...openThisWeek(n), ...doneThisWeek(n)].filter((t) => !t.bonus).map((t) => t.id);
  return { ...n, plan, mustDos: n.mustDos?.filter((id) => plan.includes(id)) };
}

function update(s: State, a: Action): State {
  const now = Date.now();
  const log = (type: string, d?: Record<string, unknown>) => [...s.events, { t: now, type, d }];
  const put = (id: string, bucket: Bucket) => (t: Task) =>
    t.id === id ? { ...t, bucket, movedAt: now, completedAt: bucket === 'done' ? now : undefined } : t;

  switch (a.type) {
    case 'reset':
      return initial();
    case 'note':
      return { ...s, events: log(a.event) };
    case 'onboard':
      return {
        ...s, onboarded: true, calibrating: true, settings: { ...s.settings, reviewDay: a.reviewDay },
        tasks: a.tasks.map((t) => ({ id: uid(), title: t.title, bucket: t.bucket, createdAt: t.createdAt, movedAt: now })),
        planWeekStart: planningWeekStart(now, s.settings.weekStartDay), weekLockedAt: now,
        events: log('onboarding_done', { tasks: a.tasks.length, minutes: a.minutes, thisWeek: a.tasks.filter((t) => t.bucket === 'this_week').length }),
      };
    case 'add':
      return { ...s, tasks: [...s.tasks, { id: a.id, title: a.title, bucket: a.bucket, createdAt: now, movedAt: now }], events: log('task_added', { bucket: a.bucket }) };
    case 'move': {
      const from = s.tasks.find((t) => t.id === a.id)?.bucket;
      const tasks = s.tasks.map(put(a.id, a.bucket)).map((t) => (t.id === a.id ? { ...t, bonus: a.bonus || undefined } : t));
      return { ...s, tasks, events: log(a.bonus ? 'bonus_added' : 'task_moved', { from, to: a.bucket }) };
    }
    case 'rename':
      return { ...s, tasks: s.tasks.map((t) => (t.id === a.id ? { ...t, title: a.title } : t)), events: log('task_renamed') };
    case 'toggleDone': {
      const t = s.tasks.find((x) => x.id === a.id);
      if (!t) return s;
      const done = t.bucket !== 'done';
      return { ...s, tasks: s.tasks.map(put(a.id, done ? 'done' : 'this_week')), events: log(done ? 'task_done' : 'task_undone') };
    }
    case 'swap':
      return {
        ...s, tasks: s.tasks.map(put(a.outId, a.to)).map(put(a.inId, 'this_week')),
        events: log('swap', { to: a.to, outAge: s.tasks.find((t) => t.id === a.outId)?.createdAt }),
      };
    case 'raiseLimit':
      return {
        ...s, settings: { ...s.settings, limit: s.settings.limit + 1 }, limitRaises: s.limitRaises + 1,
        tasks: s.tasks.map(put(a.inId, 'this_week')), events: log('limit_raised', { limit: s.settings.limit + 1 }),
      };
    case 'settings':
      return { ...s, settings: { ...s.settings, ...a.patch }, events: log('settings', a.patch) };
    case 'lockWeek': {
      let tasks = s.tasks.map((t) => (t.bonus ? { ...t, bonus: undefined } : t));
      for (const [id, b] of Object.entries(a.moves)) tasks = tasks.map(put(id, b));
      const calibrated = a.limit !== undefined;
      const events = calibrated ? [...log('limit_calibrated', { limit: a.limit })] : s.events;
      return {
        ...s, tasks, mustDos: (a.mustDos ?? []).slice(0, MAX_MUST), planWeekStart: planningWeekStart(now, s.settings.weekStartDay), weekLockedAt: now,
        calibrating: calibrated ? false : s.calibrating,
        settings: calibrated ? { ...s.settings, limit: a.limit! } : s.settings,
        events: [...events, { t: now, type: 'review_done', d: {
          minutes: a.minutes, score: a.score, week: s.planWeekStart, done: plannedDone(s).length, total: scoredCount(s), movedOut: movedOut(s).length,
          learning: s.calibrating, savedPlan: !!s.plan, mustDone: mustDone(s).length, mustDos: s.mustDos?.length ?? 0, planned: tasks.filter((t) => t.bucket === 'this_week').length,
        } }],
      };
    }
  }
}

interface Store { state: State; dispatch: Dispatch<Action>; demo: boolean; startDemo: () => void; exitDemo: () => void }
const Ctx = createContext<Store | null>(null);

/** Opens the example week at /?demo or from the welcome screen. It lives in memory, so real tasks are never touched. */
export function StoreProvider({ children }: { children: ReactNode }) {
  const [demo, setDemo] = useState(() => new URLSearchParams(location.search).has('demo'));
  const exitDemo = () => { history.replaceState(null, '', location.pathname); setDemo(false); };
  return <Session key={String(demo)} demo={demo} startDemo={() => setDemo(true)} exitDemo={exitDemo}>{children}</Session>;
}

function Session({ demo, startDemo, exitDemo, children }: Omit<Store, 'state' | 'dispatch'> & { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => (demo ? demoState() : load()));
  useEffect(() => {
    if (demo) return;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
  }, [state, demo]);
  return <Ctx.Provider value={{ state, dispatch, demo, startDemo, exitDemo }}>{children}</Ctx.Provider>;
}

export function useStore() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useStore outside StoreProvider');
  return c;
}

/* ---------- selectors ---------- */

export const openThisWeek = (s: State) => s.tasks.filter((t) => t.bucket === 'this_week');
export const doneThisWeek = (s: State) => s.tasks.filter((t) => t.bucket === 'done' && (t.completedAt ?? 0) >= s.weekLockedAt);
/** Tasks counted against the limit: open and done this week, not counting bonus tasks. */
export const weekCount = (s: State) => [...openThisWeek(s), ...doneThisWeek(s)].filter((t) => !t.bonus).length;
/** Planned tasks that were moved out, let go or deleted after the week began. */
export const movedOut = (s: State) => s.tasks.filter((t) => s.plan?.includes(t.id) && t.bucket !== 'this_week' && t.bucket !== 'done');
/** What the week is scored against. The limit uses weekCount, so a swap still frees a place. */
export const scoredCount = (s: State) => weekCount(s) + movedOut(s).length;
export const plannedDone = (s: State) => doneThisWeek(s).filter((t) => !t.bonus);
export const isMust = (s: State, t: Task) => !!s.mustDos?.includes(t.id);
/** Must-dos finished this week. One that was moved out stays in the total, so it counts as not done. */
export const mustDone = (s: State) => s.tasks.filter((t) => t.bucket === 'done' && isMust(s, t));
export const bonusDone = (s: State) => doneThisWeek(s).filter((t) => t.bonus);
/** Every planned task is done, so anything pulled in now is a bonus. */
export const weekFinished = (s: State) => openThisWeek(s).every((t) => t.bonus);

export interface PastWeek {
  reviewedAt: number; start: number; score: number; learning: boolean;
  /** Scored without a saved plan, so moved-out tasks weren't counted. */
  olderScore: boolean;
  /** Missing for reviews done before these were saved. */
  done?: number; total?: number; movedOut?: number; mustDone?: number; mustDos?: number;
  /** Tasks planned when the week was locked in. */
  planned?: number;
}
/** Reviewed weeks, newest first. Older reviews saved less, so their week and plan come from the event that locked them in. */
export function pastWeeks(s: State): PastWeek[] {
  const locks = s.events.filter((e) => e.type === 'onboarding_done' || e.type === 'review_done');
  return locks.flatMap((e, i) => {
    const d = (e.d ?? {}) as Partial<PastWeek> & { week?: number; savedPlan?: boolean };
    if (e.type !== 'review_done' || typeof d.score !== 'number') return [];
    const before = locks[i - 1];
    return [{
      ...d, reviewedAt: e.t, score: d.score, olderScore: !d.savedPlan,
      start: d.week ?? (before ? planningWeekStart(before.t, s.settings.weekStartDay) : weekStartOf(e.t, s.settings.weekStartDay)),
      learning: d.learning ?? s.events.some((x) => x.type === 'limit_calibrated' && x.t === e.t),
      planned: (before?.d?.planned ?? before?.d?.thisWeek) as number | undefined,
    }];
  }).reverse();
}

export const reviewDate = (s: State) => {
  const d = reviewDateFor(s.planWeekStart, s.settings.reviewDay, s.settings.weekStartDay);
  // A review early in the week plans that same week, so its date has already been used.
  return d <= s.weekLockedAt ? addDays(d, 7) : d;
};
/** Set up mid-week: under 5 days is too little to base a limit on, so learning runs one more week. */
export const shortLearningWeek = (s: State) => s.calibrating && reviewDate(s) - startOfDay(s.weekLockedAt) < 4.5 * DAY;
/** Review is open from review day until it's done, however late. Before that, the Review tab only shows progress. */
export const reviewDue = (s: State, now = Date.now()) => now >= reviewDate(s) && s.weekLockedAt < reviewDate(s);
export const isFull = (s: State) => !s.calibrating && weekCount(s) >= s.settings.limit;
export const inBucket = (s: State, b: Bucket) => s.tasks.filter((t) => t.bucket === b);
export const byOldest = (a: Task, b: Task) => a.createdAt - b.createdAt;
export const byNewest = (a: Task, b: Task) => b.createdAt - a.createdAt;
