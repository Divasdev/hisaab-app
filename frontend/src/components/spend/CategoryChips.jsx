import { cn } from '../../lib/cn';
import { SPEND_CATEGORIES } from '../../lib/spendCategories';

/** Every category as a word. The chosen one is filled. */
export function CategoryChips({ value, custom = [], onPick, labelledBy, disabled }) {
  return (
    <div role="group" aria-labelledby={labelledBy} className="flex flex-wrap gap-2">
      {[...SPEND_CATEGORIES, ...custom].map((c) => (
        <button
          key={c.id}
          type="button"
          disabled={disabled}
          aria-pressed={value === c.id}
          onClick={() => onPick(c.id)}
          className={cn(
            'h-11 rounded-lg border-[1.5px] px-3 pt-0.5 text-[15px] font-semibold',
            value === c.id ? 'border-accent bg-accent text-accent-ink' : 'border-line-strong bg-surface text-ink hover:bg-surface-2 active:bg-sunken',
          )}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}
