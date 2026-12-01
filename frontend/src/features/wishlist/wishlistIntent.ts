const key = 'pathly:wishlist-intent';
const intentLifetimeMs = 30 * 60_000;

interface Intent {
  courseId: string;
  returnTo: string;
  createdAt: number;
}

let pending: Intent | undefined;

export function queueWishlistIntent(courseId: string, returnTo: string) {
  pending = { courseId, returnTo, createdAt: Date.now() };
  try { sessionStorage.setItem(key, JSON.stringify(pending)); } catch { /* In-memory fallback. */ }
}

export function takeWishlistIntent(returnTo: string) {
  let intent = pending;
  try {
    const stored = sessionStorage.getItem(key);
    if (!intent && stored) intent = JSON.parse(stored) ?? undefined;
  } catch { /* In-memory fallback. */ }
  if (!intent || intent.returnTo !== returnTo) return undefined;
  pending = undefined;
  try { sessionStorage.removeItem(key); } catch { /* In-memory fallback. */ }
  if (!/^[a-f\d]{24}$/i.test(intent.courseId) || !Number.isFinite(intent.createdAt)
    || Date.now() - intent.createdAt > intentLifetimeMs) return undefined;
  return intent.courseId;
}
