/**
 * The spending half of Hisaab Karo can be switched off, so the groups half works with a backend that does not
 * have spending yet (build board parts 1 to 9). Put VITE_SPENDING=off in frontend/.env.local, and in
 * Vercel's environment variables, until parts 15 to 19 are built.
 */
export const SPENDING = import.meta.env.VITE_SPENDING !== 'off';

/**
 * Which backend the log in screens talk to. Put VITE_API=real in frontend/.env.local to send sign up, log in and
 * "who am I" to FastAPI (through the Vite proxy). Groups, expenses and spending stay on the mock until their
 * routes exist; api/client.js links the real account to a mock user with the same email so those screens work.
 */
export const REAL_API = import.meta.env.VITE_API === 'real';
