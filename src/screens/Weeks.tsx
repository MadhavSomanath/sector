import { BackButton } from '../components/ui';
import { addDays, fmtRange } from '../lib/dates';
import { pastWeeks, useStore } from '../lib/store';

/** Every reviewed week, newest first, so you can see if your plans are getting more realistic. */
export function Weeks({ onBack }: { onBack: () => void }) {
  const { state } = useStore();
  const weeks = pastWeeks(state);
  const older = weeks.some((w) => w.olderScore && !w.learning);
  return (
    <main className="pb-safe relative mx-auto min-h-dvh max-w-[480px] px-[22px] pt-6">
      <div className="mb-4"><BackButton label="Back" onClick={onBack} /></div>
      <h1 className="font-display text-[30px] leading-tight font-bold">Your weeks</h1>
      <p className="mt-1 text-muted">How much of each plan got done.</p>
      <ul className="mt-4 flex flex-col gap-2.5">
        {weeks.map((w) => {
          const details = [
            w.done !== undefined ? `${w.done} of ${w.total} done` : w.planned !== undefined && `${w.planned} planned`,
            !!w.movedOut && `${w.movedOut} moved out`,
          ].filter(Boolean).join(' · ');
          return (
            <li key={w.reviewedAt} className="flex items-center gap-3 rounded-[22px] bg-white px-4 py-3 shadow-[var(--shadow-soft)]">
              <div className="min-w-0 flex-1">
                <b className="block font-display text-[17px] leading-snug font-semibold">{fmtRange(w.start, addDays(w.start, 6))}</b>
                {details && <span className="block text-sm font-semibold text-muted">{details}</span>}
                {!!w.mustDos && <span className="block text-sm font-semibold text-muted">Must-dos: {w.mustDone} of {w.mustDos} done</span>}
                {(w.learning || w.olderScore) && <span className="block text-sm font-semibold text-muted">{w.learning ? 'Learning week' : 'Older scoring'}</span>}
              </div>
              <span className="font-display text-2xl font-bold text-coral-d">{w.total === 0 ? '–' : `${w.score}%`}</span>
            </li>
          );
        })}
      </ul>
      {older && <p className="mt-4 text-sm font-semibold text-muted">Older scoring left out tasks that were moved out of the week, so those scores may be a little high.</p>}
    </main>
  );
}
