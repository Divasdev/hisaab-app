/**
 * The spending half of Hisaab can be switched off, so the groups half works with a backend that does not
 * have spending yet (build board parts 1 to 9). Put VITE_SPENDING=off in frontend/.env.local, and in
 * Vercel's environment variables, until parts 14 to 18 are built.
 */
export const SPENDING = import.meta.env.VITE_SPENDING !== 'off';
