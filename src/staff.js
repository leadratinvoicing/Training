// Leadrat team accounts: the work-email rules shared by the sign-in and sign-up pages.
export const STAFF_DOMAIN = 'leadrat.com';
const LOCAL_RE = /^[a-z0-9](?:[a-z0-9._+-]{0,62}[a-z0-9])?$/;

/** What goes before "@leadrat.com": typing or pasting the full address keeps only the part before @. */
export const emailLocal = (v) => String(v || '').toLowerCase().replace(/\s+/g, '').replace(/@.*$/, '');
export function localProblem(v) {
  if (!v) return 'Enter your work email.';
  if (!LOCAL_RE.test(v) || v.includes('..')) return 'Use letters, numbers, dots, hyphens or underscores (for example priya.shah).';
  return '';
}
