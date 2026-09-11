/**
 * Centralized Role-Based Home & Navigation Architecture
 * ECLIPSE — SSB Border Document Screening Console (SIH26188)
 *
 * Establishes authoritative post-authentication destinations and role boundary mappings.
 * Dynamic: Evaluates the server-authenticated role claim from JWT/profile.
 * Zero hardcoded identities or badge IDs.
 */

export const ROLE_HOMES = Object.freeze({
  OFFICER: '/screening',
  SUPERVISOR: '/review',
  ANALYST: '/analytics',
  ADMIN: '/admin',
});

/**
 * Resolves canonical home destination for a given user role.
 * Fallbacks safely to /login if unauthenticated, or /screening for unknown operational roles.
 *
 * @param {string|null|undefined} role
 * @returns {string} Target path
 */
export function getRoleHome(role) {
  if (!role) return '/login';
  const normalized = String(role).trim().toUpperCase();
  return ROLE_HOMES[normalized] || '/screening';
}

/**
 * Checks if a given role possesses system administration clearance.
 *
 * @param {string|null|undefined} role
 * @returns {boolean}
 */
export function isAdminRole(role) {
  if (!role) return false;
  return String(role).trim().toUpperCase() === 'ADMIN';
}
