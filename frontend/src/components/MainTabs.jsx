import { NavLink } from 'react-router';
import { cn } from '../lib/cn';
import { SPENDING } from '../lib/features';

/** Phones only: the two halves of Hisaab Karo. Laptops have the same two in the sidebar. */
export function MainTabs() {
  if (!SPENDING) return null;
  const tab = ({ isActive }) =>
    cn('-mb-px flex h-12 items-center border-b-[2.5px] pt-1 text-[16px]', isActive ? 'border-accent-text font-semibold text-ink' : 'border-transparent font-medium text-ink-2');
  return (
    <nav aria-label="Main" className="flex gap-6 border-b border-line lg:hidden">
      <NavLink to="/" end className={tab}>
        Groups
      </NavLink>
      <NavLink to="/spending" end className={tab}>
        My spending
      </NavLink>
    </nav>
  );
}
