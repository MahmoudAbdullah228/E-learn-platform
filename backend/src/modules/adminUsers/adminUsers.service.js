import bcrypt from 'bcrypt';
import mongoose from 'mongoose';

import { env } from '../../config/env.js';
import { AdminSecurityState, ADMIN_SECURITY_STATE_ID } from '../../models/AdminSecurityState.js';
import { RefreshSession } from '../../models/RefreshSession.js';
import { User } from '../../models/User.js';
import { ApiError } from '../../utils/ApiError.js';
import { fenceActiveAdmin } from '../../services/adminAuthorization.service.js';
import { appendAuditEvent } from '../audit/audit.service.js';
import { financialIdSchema } from '../finance/finance.schemas.js';
import { adminAccessInputSchema, adminActorSchema, userStatusInputSchema } from './adminUsers.schemas.js';
import { decodeAdminUsersCursor, encodeAdminUsersCursor } from './adminUsers.cursor.js';
import { adminUserProjection, toAdminUser } from './adminUsers.presenter.js';
import { assertActiveAdminRemains, assertUserStatusChange } from './adminUsers.policy.js';

const missingUser = () => new ApiError(404, 'USER_NOT_FOUND', 'User was not found');
const stateConflict = () => new ApiError(409, 'STATE_CONFLICT', 'User state changed; reload before trying again');
const capacityConflict = () => new ApiError(409, 'SECURITY_STATE_REQUIRES_REVIEW', 'Security state requires operational review');
const queryTimeoutMs = 5_000;
const transactionOptions = { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' },
  maxCommitTimeMS: 10_000 };

async function initializeSecurityGuard() {
  if (await AdminSecurityState.exists({ _id: ADMIN_SECURITY_STATE_ID })) return;
  try { await AdminSecurityState.create({ _id: ADMIN_SECURITY_STATE_ID }); }
  catch (error) { if (error?.code !== 11000 || !error.keyPattern?._id) throw error; }
}

export function createAdminUsersService({ clock = () => new Date(), managerEmails = env.ADMIN_MANAGER_EMAILS } = {}) {
  const managers = new Set(managerEmails);
  const isProtected = user => user.roles.includes('admin') && managers.has(user.email);
  const present = (user, detail = false) => toAdminUser(user, { detail, adminAccessProtected: isProtected(user) });

  async function guardedChange(auth, operation) {
    await initializeSecurityGuard();
    return mongoose.connection.transaction(async session => {
      const now = clock();
      if (!(now instanceof Date) || !Number.isFinite(now.getTime())) throw new TypeError('Invalid security clock');
      const guard = await AdminSecurityState.findOneAndUpdate({ _id: ADMIN_SECURITY_STATE_ID,
        revision: { $lt: Number.MAX_SAFE_INTEGER } }, { $inc: { revision: 1 } }, { session });
      if (!guard) throw capacityConflict();
      await fenceActiveAdmin({ auth, session, now });
      return operation({ session, now });
    }, transactionOptions);
  }

  async function loadTarget(userId, revision, session) {
    const user = await User.findById(userId).select(`${adminUserProjection} +tokenVersion`).session(session);
    if (!user) throw missingUser();
    if (user.statusRevision !== revision) throw stateConflict();
    return user;
  }

  async function updateTarget(user, changes, { session, now, revokedReason }) {
    if (!Number.isSafeInteger(user.statusRevision) || user.statusRevision >= Number.MAX_SAFE_INTEGER
        || !Number.isSafeInteger(user.tokenVersion) || user.tokenVersion < 0
        || user.tokenVersion >= Number.MAX_SAFE_INTEGER) throw capacityConflict();
    const changed = await User.findOneAndUpdate({ _id: user.id, status: user.status,
      $or: [{ statusRevision: user.statusRevision },
        ...(user.statusRevision === 0 ? [{ statusRevision: { $exists: false } }] : [])] },
    { $set: changes, $inc: { statusRevision: 1, tokenVersion: 1 } },
    { session, returnDocument: 'after', runValidators: true }).select(adminUserProjection);
    if (!changed) throw stateConflict();
    await RefreshSession.updateMany({ userId: user.id, revokedAt: null },
      { $set: { revokedAt: now, revokedReason } }, { session });
    return present(changed, true);
  }

  return Object.freeze({
    async list(query, { actorId } = {}) {
      const after = decodeAdminUsersCursor(query.cursor, query);
      const conditions = [];
      if (query.role) conditions.push({ roles: query.role });
      if (query.status) conditions.push({ status: query.status });
      if (query.q) {
        const prefix = `^${query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`;
        conditions.push({ $or: [{ name: { $regex: prefix, $options: 'i' } },
          { email: { $regex: prefix, $options: 'i' } }] });
      }
      if (after) conditions.push({ $or: [{ createdAt: { $lt: after.createdAt } },
        { createdAt: after.createdAt, _id: { $lt: after.id } }] });
      const rows = await User.find(conditions.length ? { $and: conditions } : {})
        .select(adminUserProjection).sort({ createdAt: -1, _id: -1 }).limit(query.limit + 1)
        .maxTimeMS(queryTimeoutMs).lean();
      const page = rows.slice(0, query.limit);
      const hasMore = rows.length > query.limit;
      const manageAdmins = managers.size > 0 && actorId && Boolean(await User.exists({
        _id: actorId, roles: 'admin', status: 'active', emailVerifiedAt: { $ne: null }, email: { $in: [...managers] },
      }));
      return { users: page.map(user => present(user)), permissions: { manageAdmins: Boolean(manageAdmins) }, pagination: { hasMore,
        nextCursor: hasMore ? encodeAdminUsersCursor(page.at(-1), query) : null } };
    },

    async get(userId) {
      userId = financialIdSchema.parse(userId);
      const user = await User.findById(userId).select(adminUserProjection).maxTimeMS(queryTimeoutMs).lean();
      if (!user) throw missingUser();
      return present(user, true);
    },

    async changeStatus({ auth, userId, input, requestId }) {
      auth = adminActorSchema.parse(auth);
      userId = financialIdSchema.parse(userId);
      input = userStatusInputSchema.parse(input);
      return guardedChange(auth, async ({ session, now }) => {
        const user = await loadTarget(userId, input.expectedRevision, session);
        if (user.status === input.status) return { user: present(user, true), changed: false };
        if (input.status === 'suspended' && isProtected(user)) {
          throw new ApiError(409, 'ADMIN_MANAGER_PROTECTED', 'Configured admin managers cannot be suspended here');
        }
        const activeAdminCount = input.status === 'suspended' && user.roles.includes('admin')
          ? await User.countDocuments({ roles: 'admin', status: 'active', emailVerifiedAt: { $ne: null } }).session(session)
          : 0;
        assertUserStatusChange({ actorId: auth.userId, user, status: input.status, activeAdminCount });
        const changed = await updateTarget(user, { status: input.status, statusChangedAt: now,
          statusChangedBy: auth.userId }, { session, now, revokedReason: input.status === 'suspended'
          ? 'account_suspended' : 'account_status_changed' });
        await appendAuditEvent({ session, occurredAt: now, input: {
          actorType: 'user', actorId: auth.userId, action: 'user.status_changed', targetType: 'user',
          targetId: userId, fromStatus: user.status, toStatus: input.status,
          reason: input.reason, requestId: requestId ?? null,
        } });
        return { user: changed, changed: true };
      });
    },

    async changeAdminAccess({ auth, userId, input, requestId }) {
      auth = adminActorSchema.parse(auth);
      userId = financialIdSchema.parse(userId);
      input = adminAccessInputSchema.parse(input);
      const actorFilter = { _id: auth.userId, tokenVersion: auth.tokenVersion, roles: 'admin',
        status: 'active', emailVerifiedAt: { $ne: null }, email: { $in: [...managers] } };
      const actor = await User.findOne(actorFilter).select('+passwordHash');
      if (!actor) throw new ApiError(403, 'ADMIN_MANAGEMENT_REQUIRED', 'You do not have permission to manage admin access');
      if (!await bcrypt.compare(input.password, actor.passwordHash)) {
        throw new ApiError(403, 'ADMIN_PASSWORD_INCORRECT', 'Your current password is incorrect');
      }

      return guardedChange(auth, async ({ session, now }) => {
        if (!await User.exists({ ...actorFilter, passwordHash: actor.passwordHash }).session(session)) {
          throw new ApiError(403, 'ADMIN_CONFIRMATION_EXPIRED', 'Confirm the action again with your current password');
        }
        const user = await loadTarget(userId, input.expectedRevision, session);
        const isAdmin = user.roles.includes('admin');
        if (isAdmin === input.grant) return { user: present(user, true), changed: false };
        if (input.grant && (user.status !== 'active' || !user.emailVerifiedAt)) {
          throw new ApiError(409, 'ADMIN_TARGET_INELIGIBLE', 'Only active users with verified email can become administrators');
        }
        if (!input.grant) {
          if (user.id === auth.userId) {
            throw new ApiError(409, 'SELF_ADMIN_REVOKE_NOT_ALLOWED', 'You cannot remove your own admin access');
          }
          const activeAdminCount = await User.countDocuments({ roles: 'admin', status: 'active',
            emailVerifiedAt: { $ne: null } }).session(session);
          assertActiveAdminRemains(user, activeAdminCount);
          if (isProtected(user)) {
            throw new ApiError(409, 'ADMIN_MANAGER_PROTECTED', 'Configured admin managers cannot be removed here');
          }
        }
        const roles = input.grant ? [...user.roles, 'admin'] : user.roles.filter(role => role !== 'admin');
        const changed = await updateTarget(user, { roles }, { session, now, revokedReason: 'admin_access_changed' });
        await appendAuditEvent({ session, occurredAt: now, input: {
          actorType: 'user', actorId: auth.userId,
          action: input.grant ? 'user.admin_access_granted' : 'user.admin_access_revoked', targetType: 'user',
          targetId: userId, reason: input.reason, requestId: requestId ?? null,
        } });
        return { user: changed, changed: true };
      });
    },
  });
}
