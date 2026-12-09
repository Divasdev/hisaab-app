import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../../api';
import { useTitle } from '../../hooks/useTitle';
import { useToast } from '../../context/ToastContext';
import { cn } from '../../lib/cn';
import { dayLabel } from '../../lib/dates';
import { formatINR } from '../../lib/money';
import { spendLabel } from '../../lib/spendCategories';
import { Icon } from '../../components/Icon';
import { Button } from '../../components/ui/Button';
import { Card, List, Row, SectionHeader } from '../../components/ui/Card';
import { FormError, inputClass } from '../../components/ui/Field';
import { BottomBar, Content, LargeTitle, Page, TopBar } from '../../components/ui/Page';

const IGNORED = { otp: 'OTP', failed: 'failed payment', request: 'payment request', upcoming: 'reminder of a coming payment', promo: 'offer', balance: 'balance message', not_money: 'not about money', sender: 'other sender', not_receipt: 'not a receipt' };
const OUTCOME = { review: 'needs a look', joined: 'already had it' };
const s = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Paste bank messages. They are read once, and only what was found is kept. */
export default function ImportPage() {
  useTitle('Import messages');
  const navigate = useNavigate();
  const toast = useToast();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const box = useRef(null);
  const canPaste = Boolean(navigator.clipboard?.readText);

  async function paste() {
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) return toast('Nothing copied yet. Copy the messages first.');
      setText((t) => (t.trim() ? `${t.trim()}\n\n${clip}` : clip));
    } catch {
      box.current?.focus();
      toast('Your browser blocked that. Press and hold in the box, then Paste.');
    }
  }
  // Loaded on tap only, so the sample text is not part of every visit.
  async function sample() {
    const { sampleSms } = await import('../../mock/ingest/samples');
    setText(sampleSms());
    setError('');
  }
  async function read() {
    if (!text.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const r = await api.importSms({ text });
      setText(''); // the messages are not needed any more
      setResult(r);
      window.scrollTo(0, 0);
    } catch (err) {
      setError(err.detail || err.message);
    } finally {
      setBusy(false);
    }
  }

  if (result) return <Result r={result} again={() => setResult(null)} undo={async () => {
    await api.undoImport(result.id);
    setResult(null);
    toast('Import undone');
  }} done={() => navigate('/spending')} />;

  return (
    <Page>
      <TopBar back="/spending" backLabel="Spending" title="Import messages" />
      <Content>
        <LargeTitle>Import messages</LargeTitle>
        <p className="mt-2 text-[16px] leading-relaxed text-ink-2">Copy the payment messages from your bank and paste them here. Any number at once, in any order. OTPs and offers are skipped.</p>
        <div className="import-workbench">
          <label htmlFor="sms" className="mt-6 block text-[15px] font-semibold">
            Bank messages
          </label>
          <textarea
            id="sms"
            ref={box}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={'Sent Rs.286.00 From HDFC Bank A/C *4821 To SWIGGY On 30-11-26. Ref 6335...'}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            className={cn(inputClass, 'mt-1.5 h-56 resize-y py-3 leading-relaxed sm:h-72')}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {canPaste && (
              <Button variant="secondary" size="sm" className="h-11" icon={<Icon name="paste" size={16} />} onClick={paste}>
                Paste
              </Button>
            )}
            <Button variant="quiet" size="sm" className={cn('h-11', !canPaste && '-ml-3.5')} onClick={sample}>
              Try with sample messages
            </Button>
          </div>
        </div>
        {error && (
          <div className="mt-4">
            <FormError>{error}</FormError>
          </div>
        )}
        <section aria-labelledby="private-h">
          <SectionHeader id="private-h" title="What happens to your messages" />
          <ul className="divide-y divide-line border-y border-line text-[16px] leading-6">
            <li className="px-1 py-3">Kept: the amount, shop, date, reference and last digits of the account.</li>
            <li className="px-1 py-3">Thrown away: the message itself.</li>
            <li className="px-1 py-3">Seen by: only you. People in your groups never see this.</li>
          </ul>
          <p className="pt-3 text-[14px] text-ink-2">In this demo everything happens inside your browser and nothing is sent anywhere.</p>
        </section>
      </Content>
      <BottomBar>
        <Button size="lg" full loading={busy} disabled={!text.trim()} onClick={read}>
          Read messages
        </Button>
      </BottomBar>
    </Page>
  );
}

function Result({ r, again, undo, done }) {
  const ignored = Object.entries(r.ignored);
  const skipped = ignored.reduce((t, [, n]) => t + n, 0);
  const total = r.added + r.joined + r.review;
  const facts = [
    r.joined && `${s(r.joined, 'message')} matched a payment already here`,
    r.already && `${s(r.already, 'message')} you had imported before`,
    skipped && `${s(skipped, 'message')} skipped: ${ignored.map(([k, n]) => (n === 1 ? IGNORED[k] || k : `${n} × ${IGNORED[k] || k}`)).join(', ')}`,
  ].filter(Boolean);
  return (
    <Page>
      <TopBar back="/spending" backLabel="Spending" title="Import" />
      <Content>
        <LargeTitle>{r.added ? `${s(r.added, 'payment')} added` : total ? 'No new payments' : 'Nothing new here'}</LargeTitle>
        {facts.length > 0 && (
          <ul className="mt-3 space-y-1 text-[16px] leading-6 text-ink-2">
            {facts.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        )}
        {r.review > 0 && (
          <Card className="mt-6">
            <p className="text-[16px] font-semibold">{s(r.review, 'payment needs', 'payments need')} a look</p>
            <p className="mt-1 text-[15px] text-ink-2">They may already be here. They are not counted until you answer.</p>
            <Button size="sm" className="mt-3.5 h-11" to="/spending/review">
              Look now
            </Button>
          </Card>
        )}
        {r.payments.length > 0 && (
          <>
            <SectionHeader title="Found" />
            <List>
              {r.payments.map((p) => (
                <Row
                  key={p.id}
                  to={p.outcome === 'joined' ? undefined : `/spending/${p.id}`}
                  title={p.merchant}
                  subtitle={`${dayLabel(p.date)} · ${spendLabel(p.category)}`}
                  trailing={
                    <span className={cn('flex shrink-0 flex-col items-end', OUTCOME[p.outcome] ? 'text-ink-2' : p.direction === 'credit' ? 'text-owed' : 'text-ink')}>
                      {(OUTCOME[p.outcome] || p.direction === 'credit') && <span className="text-[13px] leading-[18px] font-semibold">{OUTCOME[p.outcome] || 'came in'}</span>}
                      <span className="tabular text-[17px] leading-6 font-bold">{formatINR(p.amount_paise, { exact: true })}</span>
                    </span>
                  }
                />
              ))}
            </List>
          </>
        )}
        {r.unread_messages.length > 0 && (
          <>
            <SectionHeader title={`Could not read ${s(r.unread_messages.length, 'message')}`} />
            <p className="-mt-1 pb-3 text-[15px] text-ink-2">Add these by hand if they matter. They are shown once and not saved.</p>
            <List>
              {r.unread_messages.map((m) => (
                <li key={m} className="px-1 py-3.5">
                  <p className="text-[15px] leading-snug break-words text-ink-2">{m}</p>
                  <Link to="/spending/new" state={{ amountText: /(?:rs\.?|inr|₹)?\s*([\d,]{2,}(?:\.\d{1,2})?)/i.exec(m)?.[1] || '' }} className="inline-flex min-h-11 items-center text-[15px] font-semibold text-accent-text underline decoration-[1.5px] underline-offset-4">
                    Add by hand
                  </Link>
                </li>
              ))}
            </List>
          </>
        )}
        <div className="mt-8 flex flex-wrap gap-2">
          <Button variant="secondary" onClick={again}>
            Import more
          </Button>
          {total > 0 && (
            <Button variant="quiet" icon={<Icon name="undo" size={16} />} onClick={undo}>
              Undo this import
            </Button>
          )}
        </div>
      </Content>
      <BottomBar>
        <Button size="lg" full onClick={done}>
          See your spending
        </Button>
      </BottomBar>
    </Page>
  );
}
