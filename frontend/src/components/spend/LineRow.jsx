import { cn } from '../../lib/cn';
import { formatINR } from '../../lib/money';
import { SOURCES, spendLabel } from '../../lib/spendCategories';
import { Row } from '../ui/Card';

const WHY_NOT = { review: 'needs a look', group: 'split in a group', settlement: 'settling up', off: 'not counted' };

/** One line of your spending. Money in says so in words. A line that is not counted says why, and is quieter. */
export function LineRow({ line, custom, date }) {
  const credit = line.direction === 'credit';
  const why = WHY_NOT[line.why_not];
  const where = line.kind === 'group_share' ? `your share, ${line.group_name}` : why ? null : SOURCES[line.source];
  return (
    <Row
      to={line.kind === 'group_share' ? `/groups/${line.group_id}/expenses/${line.expense_id}` : `/spending/${line.transaction_id}`}
      title={line.title}
      subtitle={[date, spendLabel(line.category, custom), where].filter(Boolean).join(' · ')}
      trailing={
        <span className={cn('flex shrink-0 flex-col items-end text-right', why ? 'text-ink-2' : credit ? 'text-owed' : 'text-ink')}>
          {(why || credit) && <span className="text-[13px] leading-[18px] font-semibold">{why || 'came in'}</span>}
          <span className="tabular text-[17px] leading-6 font-bold">{formatINR(line.amount_paise, { exact: true })}</span>
        </span>
      }
    />
  );
}
