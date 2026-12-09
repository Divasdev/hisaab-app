import { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { api, gql } from '../../api';
import { TRANSACTION_FORM } from '../../api/queries';
import { useApi } from '../../hooks/useApi';
import { useTitle } from '../../hooks/useTitle';
import { useToast } from '../../context/ToastContext';
import { cn } from '../../lib/cn';
import { todayISO } from '../../lib/dates';
import { formatAmountInput, formatINR, MAX_EXPENSE_PAISE, paiseToInput, parseToPaise } from '../../lib/money';
import { METHODS } from '../../lib/spendCategories';
import { Icon } from '../../components/Icon';
import { CategoryChips } from '../../components/spend/CategoryChips';
import { Button, IconButton } from '../../components/ui/Button';
import { FormError, TextField } from '../../components/ui/Field';
import { BottomBar, Content, ErrorPage, Page, TopBar } from '../../components/ui/Page';
import { Segmented } from '../../components/ui/Segmented';
import { Skeleton } from '../../components/ui/Skeleton';

/** Add a payment no message covers (cash, mostly), or fix one that was read wrongly. */
export default function TransactionFormPage() {
  const { paymentId } = useParams();
  const editing = Boolean(paymentId);
  useTitle(editing ? 'Edit payment' : 'Add payment');
  const form = useApi(() => gql(TRANSACTION_FORM, { id: Number(paymentId || 0), editing }), [paymentId]);
  if (form.error && !form.data) return <ErrorPage error={form.error} back="/spending" />;
  if (!form.data)
    return (
      <Page>
        <TopBar alwaysShowTitle title={editing ? 'Edit payment' : 'Add payment'} back="/spending" backLabel="Spending" />
        <Content>
          <Skeleton className="mt-6 h-14 w-48" />
          <Skeleton className="mt-8 h-12 w-full" />
        </Content>
      </Page>
    );
  return <Form key={paymentId || 'new'} t={form.data.transaction} custom={form.data.spend_categories} />;
}

function Form({ t, custom }) {
  const navigate = useNavigate();
  const toast = useToast();
  const prefill = useLocation().state?.amountText || '';
  const [direction, setDirection] = useState(t?.direction || 'debit');
  const [amountText, setAmountText] = useState(t ? formatAmountInput(paiseToInput(t.amount_paise)) : formatAmountInput(prefill));
  const [merchant, setMerchant] = useState(t?.merchant || '');
  const [category, setCategory] = useState(t && t.category !== 'income' ? t.category : null);
  const [date, setDate] = useState(t?.date || todayISO());
  const [method, setMethod] = useState(t?.payment_method || 'cash');
  const [note, setNote] = useState(t?.note || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const amount = parseToPaise(amountText);
  const credit = direction === 'credit';
  const back = t ? `/spending/${t.id}` : '/spending';
  const problem = !amount ? 'Enter an amount' : amount > MAX_EXPENSE_PAISE ? `Keep it under ${formatINR(MAX_EXPENSE_PAISE)}` : !merchant.trim() ? (credit ? 'Say who it came from' : 'Say where it went') : !date || date > todayISO() ? 'Pick a date up to today' : null;

  async function save(e) {
    e?.preventDefault();
    if (problem || busy) return;
    setBusy(true);
    setError('');
    const body = { direction, amount_paise: amount, merchant: merchant.trim(), category: credit ? 'income' : category || 'other', date, payment_method: method, note };
    try {
      if (t) {
        await api.updateTransaction(t.id, body);
        toast('Changes saved');
        navigate(back, { replace: true });
      } else {
        const made = await api.createTransaction(body);
        toast(`${made.merchant} added`, { action: { label: 'Undo', onClick: () => api.deleteTransaction(made.id) } });
        navigate(`/spending?month=${date.slice(0, 7)}`, { replace: true });
      }
    } catch (err) {
      setError(err.detail || err.message);
      setBusy(false);
    }
  }

  return (
    <Page>
      <TopBar
        alwaysShowTitle
        title={t ? 'Edit payment' : 'Add payment'}
        left={
          <IconButton label="Close without saving" onClick={() => navigate(back)}>
            <Icon name="x" size={22} />
          </IconButton>
        }
      />
      <Content>
        <form id="payment-form" className="paper-form" onSubmit={save} noValidate>
          <Segmented
            label="Money out or in"
            value={direction}
            onChange={setDirection}
            options={[
              { value: 'debit', label: 'I paid' },
              { value: 'credit', label: 'Came in' },
            ]}
          />
          <div className="mt-6">
            <label htmlFor="amount" className="block text-[15px] font-semibold text-ink">
              Amount<span className="sr-only"> in rupees</span>
            </label>
            <div className={cn('mt-1 flex items-baseline gap-1.5 border-b-2 border-line-strong pt-1 pb-1.5 font-display leading-[1.3] focus-within:border-accent-text', amountText.length > 10 ? 'text-[34px]' : 'text-[46px]')}>
              <span aria-hidden="true" className={amount ? 'text-accent-text' : 'text-ink-3'}>
                ₹
              </span>
              <input id="amount" inputMode="decimal" autoComplete="off" autoFocus={!t} placeholder="0" value={amountText} onChange={(e) => setAmountText(formatAmountInput(e.target.value))} className="tabular min-w-0 flex-1 bg-transparent text-accent-text caret-accent-text outline-none placeholder:text-ink-3 focus-visible:outline-none" />
            </div>
          </div>
          <TextField className="mt-6" label={credit ? 'From' : 'Paid to'} placeholder={credit ? 'Papa, scholarship, refund' : 'Chai stall, auto, bookshop'} value={merchant} onChange={(e) => setMerchant(e.target.value)} maxLength={40} autoComplete="off" />
          {!credit && (
            <div className="mt-6">
              <p id="cat-label" className="pb-2 text-[15px] font-semibold text-ink">
                Category
              </p>
              <CategoryChips value={category} custom={custom} onPick={setCategory} labelledBy="cat-label" />
            </div>
          )}
          <div className="mt-6">
            <p className="pb-2 text-[15px] font-semibold text-ink">Paid with</p>
            <div role="group" aria-label="Paid with" className="flex flex-wrap gap-2">
              {Object.entries(METHODS).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={method === id}
                  onClick={() => setMethod(id)}
                  className={cn('h-11 rounded-lg border-[1.5px] px-3 pt-0.5 text-[15px] font-semibold', method === id ? 'border-accent bg-accent text-accent-ink' : 'border-line-strong bg-surface text-ink hover:bg-surface-2')}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <TextField className="mt-6" label="Date" type="date" max={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} inputClassName="[&::-webkit-calendar-picker-indicator]:opacity-60" />
          <TextField className="mt-6" label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} autoComplete="off" />
          {error && (
            <div className="mt-5">
              <FormError>{error}</FormError>
            </div>
          )}
        </form>
      </Content>
      <BottomBar>
        {problem && <p className="pb-2 text-center text-[14px] text-ink-2">{problem}</p>}
        <Button type="submit" form="payment-form" size="lg" full loading={busy} disabled={Boolean(problem)}>
          {t ? 'Save changes' : 'Save payment'}
        </Button>
      </BottomBar>
    </Page>
  );
}
