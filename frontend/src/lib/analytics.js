/**
 * Page addresses are cleaned before they go to Vercel Analytics:
 * - an invite token lets anyone join a group, and a reset token lets anyone set a password,
 *   so neither may ever leave the app
 * - group and expense numbers are private, and "/groups/[id]" counts all groups as one page
 * - anything after ? or # is dropped
 */
export function cleanUrl(url) {
  const { origin, pathname } = new URL(url);
  const path = pathname
    .replace(/^\/+join\/+[^/]+/i, '/join/[token]')
    .replace(/^\/+reset\/+[^/]+/i, '/reset/[token]')
    .replace(/\/\d+(?=\/|$)/g, '/[id]');
  return origin + path;
}

export const beforeSend = (event) => ({ ...event, url: cleanUrl(event.url) });
