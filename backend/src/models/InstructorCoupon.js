import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, immutable: true },
  code: { type: String, required: true, match: /^[A-Z0-9][A-Z0-9-]{2,23}$/, immutable: true },
  expiresAt: { type: Date, required: true, immutable: true },
  maxUses: { type: Number, required: true, min: 1, max: 10000, validate: Number.isInteger, immutable: true },
  disabledAt: { type: Date, default: null },
  checkoutRevision: { type: Number, default: 0, select: false },
}, { timestamps: true });

schema.index({ courseId: 1, code: 1 }, { unique: true });
schema.index({ courseId: 1, createdAt: -1, _id: -1 });
export const InstructorCoupon = mongoose.model('InstructorCoupon', schema);
