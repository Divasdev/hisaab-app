import { useState } from 'react';
import { api, gql } from '../../api';
import { SOURCES_SCREEN } from '../../api/queries';
import { useApi } from '../../hooks/useApi';
import { useTitle } from '../../hooks/useTitle';
import { useToast } from '../../context/ToastContext';
import { cn } from '../../lib/cn';
import { dayLabel, timeAgo, toISODate } from '../../lib/dates';
import { SOURCES, spendLabel } from '../../lib/spendCategories';
import { Icon } from '../../components/Icon';
import { Button } from '../../components/ui/Button';
import { Card, List, Row, SectionHeader } from '../../components/ui/Card';
import { inputClass } from '../../components/ui/Field';
import { Content, ErrorPage, LargeTitle, Page, TopBar } from '../../components/ui/Page';
import { ConfirmSheet, Sheet } from '../../components/ui/Sheet';
import { ListSkeleton } from '../../components/ui/Skeleton';

const parts = (i) =>
  [i.added && `${i.added} added`, i.joined && `${i.joined} matched`, i.already && `${i.already} seen before`, i.review && `${i.review} to look at`, i.unread && `${i.unread} unread`]
    .filter(Boolean)
    .join(' · ') || 'Nothing new';

/** Where spending comes from, what Hisaab Karo has learned, and how to take it all back. */
export default function SourcesPage() {
  useTitle('Messages, Gmail and your data');
  const toast = useToast();
  const screen = useApi(() => gql(SOURCES_SCREEN), []);
  const [sheet, setSheet] = useState(null); // 'connect' | 'disconnect' | 'wipe'
  const [busy, setBusy] = useState(null);
  const [name, setName] = useState('');
  if (screen.error && !screen.data) return <ErrorPage error={screen.error} back="/spending" />;
  const d = screen.data?.spend_sources;
  const custom = screen.data?.spend_categories || [];
  const gmail = d?.gmail;

  const run = async (key, fn, done) => {
    setBusy(key);
    try {
      const r = await fn();
      done?.(r);
    } catch (err) {
      toast(err.detail || err.message);
    } finally {
      setBusy(null);
    }
  };
  const sync = () =>
    run('sync', api.syncGmail, (r) => toast(r.added || r.joined || r.review ? `${r.added} added, ${r.joined} matched${r.review ? `, ${r.review} to look at` : ''}` : 'Nothing new in Gmail'));
  const connect = () =>
    run('connect', api.startGmail, (r) => {
      // The real server answers with Google's own consent page.
      if (r.auth_url) return window.location.assign(r.auth_url);
      setSheet(null);
      sync();
    });

  return (
    <Page>
      <TopBar back="/spending" backLabel="Spending" title="Your data" />
      <Content>
        <LargeTitle>Messages, Gmail and your data</LargeTitle>
        {!d ? (
          <ListSkeleton rows={4} className="mt-6" />
        ) : (
          <>
            <SectionHeader title="Bank messages" action={<Button size="sm" variant="secondary" className="h-11" to="/spending/import">Import</Button>} />
            <p className="border-y border-line px-1 py-4 text-[16px] leading-relaxed text-ink-2">You copy and paste them. A website is not allowed to read your messages by itself, and Hisaab Karo does not try to.</p>

            <SectionHeader title="Gmail receipts" />
            {gmail ? (
              <Card>
                <p className="text-[16px] font-semibold break-words">{gmail.status === 'connected' ? `Connected to ${gmail.email}` : 'Google needs you to connect again'}</p>
                <p className="mt-1 text-[15px] text-ink-2">
                  {busy === 'sync' ? 'Checking now…' : gmail.last_sync_at ? `Last checked ${timeAgo(gmail.last_sync_at)}` : 'Not checked yet'}
                  {gmail.last_error && <span className="block font-medium text-owe">{gmail.last_error}</span>}
                </p>
                <div className="mt-3.5 flex flex-wrap gap-2">
                  {gmail.status === 'connected' ? (
                    <Button size="sm" className="h-11" loading={busy === 'sync'} disabled={Boolean(busy)} onClick={sync}>
                      Check now
                    </Button>
                  ) : (
                    <Button size="sm" className="h-11" onClick={() => setSheet('connect')}>
                      Connect again
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" className="h-11" disabled={Boolean(busy)} onClick={() => setSheet('disconnect')}>
                    Disconnect
                  </Button>
                </div>
              </Card>
            ) : (
              <Card>
                <p className="text-[16px] leading-relaxed text-ink-2">Finds receipts from shops like Swiggy, Amazon and Uber, and matches them to your bank messages. Optional.</p>
                <Button size="sm" variant="secondary" className="mt-3.5 h-11" onClick={() => setSheet('connect')}>
                  Connect Gmail
                </Button>
              </Card>
            )}

            {d.imports.length > 0 && (
              <section aria-labelledby="history-h">
                <SectionHeader id="history-h" title="History" />
                <List>
                  {d.imports.slice(0, 10).map((i) => (
                    <li key={i.id} className="flex flex-wrap items-center gap-x-3 px-1 py-3.5">
                      <span className="min-w-0 flex-1">
                        <span className={cn('block text-[16px] font-semibold', i.undone && 'struck text-ink-2')}>
                          {SOURCES[i.source]}, {dayLabel(toISODate(new Date(i.created_at)))}
                        </span>
                        <span className="block text-[14px] text-ink-2">{i.undone ? 'Undone' : parts(i)}</span>
                      </span>
                      {!i.undone && i.added + i.joined + i.review > 0 && (
                        <Button variant="quiet" size="sm" className="-mr-3.5 h-11" disabled={Boolean(busy)} onClick={() => setSheet({ undo: i })}>
                          Undo
                        </Button>
                      )}
                    </li>
                  ))}
                </List>
              </section>
            )}

            <section aria-labelledby="learned-h">
              <SectionHeader id="learned-h" title="What Hisaab Karo remembers" />
              {d.rules.length ? (
                <List>
                  {d.rules.map((r) => (
                    <Row
                      key={r.id}
                      title={r.merchant}
                      subtitle={`Always ${spendLabel(r.category, custom)}`}
                      trailing={
                        <Button variant="quiet" size="sm" className="-mr-3.5 h-11" disabled={Boolean(busy)} onClick={() => run(`r${r.id}`, () => api.deleteRule(r.id), () => toast(`Forgot ${r.merchant}`))}>
                          Forget
                        </Button>
                      }
                    />
                  ))}
                </List>
              ) : (
                <p className="border-y border-line px-1 py-4 text-[16px] text-ink-2">Nothing yet. Change a payment&apos;s category and it will offer to remember.</p>
              )}
            </section>

            <section aria-labelledby="own-h">
              <SectionHeader id="own-h" title="Your own categories" />
              {custom.length > 0 && (
                <List>
                  {custom.map((c) => (
                    <Row
                      key={c.id}
                      title={c.label}
                      trailing={
                        <Button variant="quiet" size="sm" className="-mr-3.5 h-11" disabled={Boolean(busy)} onClick={() => setSheet({ category: c })}>
                          Remove
                        </Button>
                      }
                    />
                  ))}
                </List>
              )}
              <form
                className="mt-4 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (name.trim()) run('cat', () => api.createCategory({ name }), (c) => (setName(''), toast(`${c.label} added`)));
                }}
              >
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} placeholder="Electronics, gym, gifts" aria-label="New category" className={cn(inputClass, 'min-w-0 flex-1')} />
                <Button type="submit" variant="secondary" loading={busy === 'cat'} disabled={!name.trim()}>
                  Add
                </Button>
              </form>
            </section>

            <section aria-labelledby="wipe-h" className="pt-8">
              <SectionHeader id="wipe-h" title="Delete imported data" />
              <p className="text-[15px] leading-relaxed text-ink-2">
                {d.imported_count ? `${d.imported_count} payments came from messages and email. Payments you typed in and your groups are not touched.` : 'There is nothing imported to delete.'}
              </p>
              {d.imported_count > 0 && (
                <Button variant="danger" className="mt-4" icon={<Icon name="trash" size={18} />} onClick={() => setSheet('wipe')}>
                  Delete everything imported
                </Button>
              )}
            </section>
          </>
        )}
      </Content>

      <Sheet
        open={sheet === 'connect'}
        onClose={() => setSheet(null)}
        title="Connect Gmail"
        footer={
          <Button size="lg" full loading={busy === 'connect'} onClick={connect}>
            Continue
          </Button>
        }
      >
        <ul className="divide-y divide-line border-y border-line text-[16px] leading-6">
          <li className="py-3">Hisaab Karo looks only for receipts from shops it knows. It does not open your other emails.</li>
          <li className="py-3">It keeps the shop, amount, date and order number. Not the email.</li>
          <li className="py-3">It can read, never send or delete. You can disconnect whenever you like.</li>
        </ul>
        <p className="pt-4 text-[14px] leading-relaxed text-ink-2">This demo uses a made-up inbox. No Google account is opened.</p>
      </Sheet>

      <Sheet
        open={sheet === 'disconnect'}
        onClose={() => setSheet(null)}
        title="Disconnect Gmail?"
        description="Hisaab Karo gives up its access to your email either way."
        footer={
          <div className="grid gap-2">
            <Button size="lg" full loading={busy === 'keep'} disabled={Boolean(busy)} onClick={() => run('keep', () => api.disconnectGmail({ delete_data: false }), () => (setSheet(null), toast('Gmail disconnected')))}>
              Disconnect, keep the payments
            </Button>
            <Button variant="danger" size="lg" full loading={busy === 'drop'} disabled={Boolean(busy)} onClick={() => run('drop', () => api.disconnectGmail({ delete_data: true }), () => (setSheet(null), toast('Gmail disconnected, its payments deleted')))}>
              Disconnect and delete them
            </Button>
          </div>
        }
      >
        <p className="text-[16px] leading-relaxed text-ink-2">Deleting removes only what came from Gmail. Payments from bank messages stay.</p>
      </Sheet>

      <ConfirmSheet
        open={Boolean(sheet?.undo)}
        onClose={() => setSheet(null)}
        title="Undo this import?"
        confirmLabel="Undo import"
        busy={busy === 'undo'}
        onConfirm={() => run('undo', () => api.undoImport(sheet.undo.id), () => (setSheet(null), toast('Import undone')))}
      >
        Removes every payment it added, including ones you have changed since. You can import the same messages again later.
      </ConfirmSheet>

      <ConfirmSheet
        open={Boolean(sheet?.category)}
        onClose={() => setSheet(null)}
        title={`Remove ${sheet?.category?.label || 'category'}?`}
        confirmLabel="Remove"
        busy={busy === 'rm'}
        onConfirm={() => run('rm', () => api.deleteCategory(sheet.category.id), () => (setSheet(null), toast('Category removed')))}
      >
        Its payments move to Other, and anything remembered for it is forgotten.
      </ConfirmSheet>

      <ConfirmSheet
        open={sheet === 'wipe'}
        onClose={() => setSheet(null)}
        title="Delete everything imported?"
        confirmLabel="Delete it all"
        busy={busy === 'wipe'}
        onConfirm={() => run('wipe', api.deleteImported, (r) => (setSheet(null), toast(`${r.removed} payments deleted`)))}
      >
        This cannot be undone. Payments you typed in and everything in your groups stay.
      </ConfirmSheet>
    </Page>
  );
}
