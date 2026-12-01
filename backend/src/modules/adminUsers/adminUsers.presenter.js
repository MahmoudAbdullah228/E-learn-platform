export const adminUserProjection = '_id name email roles status instructorStatus emailVerifiedAt createdAt updatedAt +statusRevision';

export function toAdminUser(user, { detail = false, adminAccessProtected = false } = {}) {
  return {
    id: String(user._id), name: user.name, email: user.email, roles: [...user.roles],
    status: user.status, instructorStatus: user.instructorStatus,
    emailVerified: Boolean(user.emailVerifiedAt), adminAccessProtected,
    revision: user.statusRevision ?? 0,
    ...(detail ? { createdAt: user.createdAt, updatedAt: user.updatedAt } : {}),
  };
}
