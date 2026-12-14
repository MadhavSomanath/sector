import { URGENT_ID } from '../lib/demo';
import { useStore } from '../lib/store';
import { useUI } from '../lib/ui';

/** Guides a visitor through the example week: swap, then review. */
export function DemoBar() {
  const { state, exitDemo } = useStore();
  const ui = useUI();
  const did = (...types: string[]) => state.events.some((e) => types.includes(e.type) && !e.d?.sample);
  const step = did('review_done')
    ? { title: 'Week closed, next one planned', sub: 'That’s one week in Sector.', cta: 'Start my own', go: exitDemo }
    : did('swap', 'limit_raised')
      ? { title: 'Now close the week', sub: 'See the score and plan the next one.', cta: 'Review', go: ui.startReview }
      : { title: 'One more task came up', sub: 'This week is already full. Try adding it.', cta: 'Add it', go: () => ui.placeThisWeek(URGENT_ID) };
  return (
    <section aria-label="Example week" className="mx-[22px] mt-4 rounded-[22px] bg-ink px-4 pt-2.5 pb-3.5 text-white">
      <div className="flex items-center justify-between text-[13px] font-bold">
        <span>Example week · sample data</span>
        <button onClick={exitDemo} className="-mr-2 h-9 px-2 underline underline-offset-2">Leave</button>
      </div>
      <div className="flex items-center gap-3" aria-live="polite">
        <div className="flex-1">
          <b className="block font-display text-[17px] leading-snug font-semibold">{step.title}</b>
          <span className="text-sm font-semibold">{step.sub}</span>
        </div>
        <button onClick={step.go} className="h-11 shrink-0 rounded-full bg-white px-4 font-display font-semibold text-ink">{step.cta}</button>
      </div>
    </section>
  );
}
