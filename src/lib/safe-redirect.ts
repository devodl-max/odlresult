/**
 * Strict Client-Side Path Traversal (CSPT) & Safe Redirect Utility
 * Enforces strict URL path validation, rejecting open redirects, protocol smuggling,
 * encoded path traversal (%2e%2e, %2f, %5c), and arbitrary user-controlled redirects.
 */

const ALLOWED_INTERNAL_ROUTES = new Set([
  '/',
  '/student/login',
  '/student/result',
  '/result',
  '/admin/login',
  '/admin/dashboard',
  '/admin/results/upload',
  '/admin/results/batches',
  '/admin/students',
  '/admin/programmes',
  '/admin/courses',
  '/admin/audit-logs',
  '/admin/import',
]);

/**
 * Validates whether a given destination URL is a safe, known internal route
 */
export function isSafeInternalRoute(targetUrl?: string | null): boolean {
  if (!targetUrl || typeof targetUrl !== 'string') return false;

  const trimmed = targetUrl.trim();

  // Reject external protocols, protocol-relative URLs, data URIs, javascript URIs, backslashes, control characters
  if (
    trimmed.startsWith('//') ||
    trimmed.includes(':') ||
    trimmed.includes('\\') ||
    trimmed.includes('%0a') ||
    trimmed.includes('%0d') ||
    trimmed.includes('%2e') ||
    trimmed.includes('%2f') ||
    trimmed.includes('%5c') ||
    trimmed.includes('..') ||
    /^[a-z0-9]+:/i.test(trimmed)
  ) {
    return false;
  }

  // Must start with '/' and not '//'
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return false;

  // Extract path portion before query parameters or hashes
  const pathOnly = trimmed.split('?')[0].split('#')[0];

  return ALLOWED_INTERNAL_ROUTES.has(pathOnly);
}

/**
 * Resolves a safe redirect path, falling back to a default route if invalid
 */
export function getSafeRedirectPath(
  targetUrl: string | undefined | null,
  fallbackRoute: string = '/admin/dashboard'
): string {
  if (isSafeInternalRoute(targetUrl)) {
    const trimmed = targetUrl!.trim();
    const pathOnly = trimmed.split('?')[0].split('#')[0];
    return pathOnly;
  }
  return fallbackRoute;
}
