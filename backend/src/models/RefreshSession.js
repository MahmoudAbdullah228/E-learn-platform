import mongoose from 'mongoose';

const refreshSessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    familyId: { type: String, required: true, unique: true },
    tokenHash: { type: String, required: true, unique: true, select: false },
    usedTokenHashes: { type: [String], default: [], select: false },
    tokenVersion: { type: Number, required: true, min: 0 },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    learningRevision: { type: Number, default: 0, select: false },
    adminActionRevision: { type: Number, default: 0, min: 0, max: Number.MAX_SAFE_INTEGER,
      validate: Number.isSafeInteger, select: false },
    revokedReason: {
      type: String,
      enum: [
        'logout',
        'logout_all',
        'password_reset',
        'reuse_detected',
        'account_suspended',
        'account_status_changed',
        'admin_access_changed',
        'rotation_limit',
      ],
      default: null,
    },
  },
  { timestamps: true },
);

refreshSessionSchema.index({ usedTokenHashes: 1 });
refreshSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
refreshSessionSchema.index({ userId: 1, revokedAt: 1 });

export const RefreshSession = mongoose.model('RefreshSession', refreshSessionSchema);
