import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

import { env } from '../../config/env.js';
import { AuthEmailRequest } from '../../models/AuthEmailRequest.js';
import { User } from '../../models/User.js';
import { ApiError } from '../../utils/ApiError.js';

const CODE_TTL_MS = 5 * 60_000;
const RESEND_AFTER_SECONDS = 60;
const MAX_ATTEMPTS = 5;
const PURPOSE = 'login_code';
const eligibleStudent = {
  status: 'active',
  emailVerifiedAt: { $ne: null },
  roles: { $eq: 'student', $nin: ['instructor', 'admin'] },
};

function hashCode(email, code) {
  return createHmac('sha256', env.REFRESH_TOKEN_PEPPER)
    .update(JSON.stringify([PURPOSE, email, code])).digest('hex');
}

export function createLoginCodeService({ emailSender, clock = () => new Date() }) {
  return Object.freeze({
    async requestCode({ email }) {
      const now = clock();
      await AuthEmailRequest.create({ email, purpose: PURPOSE, availableAt: now,
        expiresAt: new Date(now.getTime() + CODE_TTL_MS) });
      return { resendAfterSeconds: RESEND_AFTER_SECONDS };
    },

    async deliverCode({ email, requestId, requestedAt, signal }) {
      signal?.throwIfAborted();
      const now = clock();
      const code = String(randomInt(1_000_000)).padStart(6, '0');
      const hash = hashCode(email, code);
      const user = await User.findOneAndUpdate({
        email, ...eligibleStudent,
        $or: [
          { 'loginCode.requestedAt': { $exists: false } },
          { 'loginCode.requestedAt': { $lte: new Date(requestedAt.getTime() - RESEND_AFTER_SECONDS * 1000) } },
          { 'loginCode.requestId': requestId, 'loginCode.deliveryFailed': true },
        ],
      }, [{ $set: { loginCode: {
        hash, requestId, requestedAt, expiresAt: new Date(now.getTime() + CODE_TTL_MS),
        attemptsRemaining: MAX_ATTEMPTS, tokenVersion: '$tokenVersion',
      } } }], { updatePipeline: true, timestamps: false });
      signal?.throwIfAborted();
      if (!user) return;
      try {
        await emailSender.sendLoginCode({ recipientEmail: user.email, code });
      } catch (error) {
        await User.updateOne({ _id: user.id, 'loginCode.requestId': requestId, 'loginCode.hash': hash }, {
          $set: { 'loginCode.deliveryFailed': true },
          $unset: { 'loginCode.hash': '' },
        }, { timestamps: false });
        throw error;
      }
    },

    async verifyCode({ email, code }) {
      const hash = hashCode(email, code);
      // The pre-image records which code spent the attempt. A successful match exhausts it atomically.
      const matches = { $eq: ['$loginCode.hash', hash] };
      const user = await User.findOneAndUpdate({
        email, ...eligibleStudent,
        'loginCode.hash': { $type: 'string' },
        'loginCode.expiresAt': { $gt: clock() },
        'loginCode.attemptsRemaining': { $gt: 0 },
        $expr: { $eq: ['$loginCode.tokenVersion', '$tokenVersion'] },
      }, [{ $set: {
        'loginCode.hash': { $cond: [matches, '$$REMOVE', '$loginCode.hash'] },
        'loginCode.attemptsRemaining': { $cond: [matches, 0, { $subtract: ['$loginCode.attemptsRemaining', 1] }] },
      } }], { returnDocument: 'before', updatePipeline: true, timestamps: false }).select('+loginCode +tokenVersion');
      if (!user || !timingSafeEqual(Buffer.from(user.loginCode.hash), Buffer.from(hash))) {
        throw new ApiError(401, 'INVALID_LOGIN_CODE', 'The sign-in code is invalid or expired');
      }
      return user;
    },
  });
}
