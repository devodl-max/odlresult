/**
 * Single source for the JWT signing key.
 * Refuses missing, short, or previously-published default secrets: anyone who knows the
 * secret can mint admin sessions, so a weak value must never be accepted silently.
 */

// Values that have appeared in this repository and must be treated as public
const PUBLISHED_SECRETS = new Set([
  'ssu_super_secret_admin_jwt_key_2026_change_in_production',
  'ssu_student_session_secret_key_2026',
  'replace_with_a_strong_random_secret',
]);

const MIN_LENGTH = 32;

export const ADMIN_AUDIENCE = 'ssu-admin';
export const STUDENT_AUDIENCE = 'ssu-student';

let cachedKey: Uint8Array | null = null;

export function getJwtSecretKey(): Uint8Array {
  if (cachedKey) return cachedKey;

  const raw = process.env.JWT_SECRET?.trim();
  let problem: string | null = null;
  if (!raw) problem = 'JWT_SECRET is not set';
  else if (raw.length < MIN_LENGTH) problem = `JWT_SECRET is shorter than ${MIN_LENGTH} characters`;
  else if (PUBLISHED_SECRETS.has(raw)) problem = 'JWT_SECRET is a published default value';

  if (problem) {
    const message = `${problem}. Set a strong random secret, e.g. \`openssl rand -base64 48\`. Sessions are disabled until this is fixed.`;
    console.error(`[auth] ${message}`);
    throw new Error(message);
  }

  cachedKey = new TextEncoder().encode(raw);
  return cachedKey;
}
