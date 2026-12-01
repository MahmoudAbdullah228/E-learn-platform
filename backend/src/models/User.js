import mongoose from 'mongoose';

import { createInstructorLinksField } from './instructorLinks.schema.js';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    roles: {
      type: [String],
      enum: ['student', 'instructor', 'admin'],
      default: ['student'],
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'suspended'],
      default: 'active',
      required: true,
    },
    instructorStatus: {
      type: String,
      enum: ['none', 'pending', 'approved', 'rejected'],
      default: 'none',
      required: true,
    },
    instructorProfile: {
      type: new mongoose.Schema(
        {
          bio: { type: String, required: true, trim: true, minlength: 50, maxlength: 2000 },
          expertise: { type: String, required: true, trim: true, minlength: 2, maxlength: 200 },
          links: createInstructorLinksField(),
        },
        { _id: false },
      ),
      default: undefined,
    },
    avatarAssetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MediaAsset',
      default: null,
    },
    mediaRevision: { type: Number, default: 0, select: false },
    instructorReviewRevision: { type: Number, default: 0, select: false },
    checkoutRevision: { type: Number, default: 0, select: false },
    learningRevision: { type: Number, default: 0, select: false },
    learningStreak: {
      type: new mongoose.Schema({
        currentStreakDays: { type: Number, default: 0 },
        longestStreakDays: { type: Number, default: 0 },
        lastStudyDate: { type: String, default: null },
        lastStudyAt: { type: Date, default: null },
        timezone: { type: String, maxlength: 100 },
        todayCompletedLessons: { type: Number, default: 0 },
        dailyGoalMinutes: { type: Number, default: 30, enum: [15, 30, 45, 60] },
        freezesAvailable: { type: Number, default: 0, min: 0, max: 2, validate: Number.isInteger },
        lastFrozenDate: { type: String, default: null },
        milestoneAwards: {
          type: [new mongoose.Schema({
            days: { type: Number, enum: [3, 7, 14, 30], required: true },
            earnedOn: { type: String, default: null },
          }, { _id: false })],
          default: [],
        },
      }, { _id: false }),
      select: false,
    },
    payoutAdmissionRevision: { type: Number, default: 0, select: false },
    adminActionRevision: { type: Number, default: 0, min: 0, max: Number.MAX_SAFE_INTEGER,
      validate: Number.isSafeInteger, select: false },
    statusRevision: { type: Number, default: 0, min: 0, max: Number.MAX_SAFE_INTEGER,
      validate: Number.isSafeInteger, select: false },
    statusChangedAt: { type: Date, default: null, select: false },
    statusChangedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, select: false },
    emailVerifiedAt: {
      type: Date,
      default: null,
    },
    tokenVersion: {
      type: Number,
      default: 0,
      min: 0,
      required: true,
      select: false,
    },
    passwordReset: {
      type: new mongoose.Schema({
        tokenHash: String,
        expiresAt: Date,
        issuanceId: String,
        issuanceUntil: Date,
        lastIssuedAt: Date,
      }, { _id: false }),
      select: false,
    },
    loginCode: {
      type: new mongoose.Schema({
        hash: String,
        expiresAt: Date,
        requestedAt: Date,
        requestId: String,
        deliveryFailed: Boolean,
        attemptsRemaining: Number,
        tokenVersion: Number,
      }, { _id: false }),
      select: false,
    },
    passwordVersion: {
      type: Number,
      default: 0,
      min: 0,
      required: true,
      select: false,
    },
  },
  { timestamps: true },
);

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ createdAt: -1, _id: -1 });
userSchema.index({ status: 1, createdAt: -1, _id: -1 });
userSchema.index({ roles: 1, status: 1, createdAt: -1, _id: -1 });
userSchema.index({ 'passwordReset.tokenHash': 1 }, {
  unique: true,
  partialFilterExpression: { 'passwordReset.tokenHash': { $type: 'string' } },
});

export const User = mongoose.model('User', userSchema);
