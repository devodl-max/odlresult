// Runs once when the server starts: refuse to boot with a missing or published JWT secret.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { getJwtSecretKey } = await import('./lib/jwt-secret');
  getJwtSecretKey();
}
