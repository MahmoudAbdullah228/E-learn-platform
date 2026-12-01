import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, immutable: true },
}, { timestamps: { createdAt: true, updatedAt: false } });

schema.index({ studentId: 1, courseId: 1 }, { unique: true });
schema.index({ studentId: 1, createdAt: -1, _id: -1 });
export const SavedCourse = mongoose.model('SavedCourse', schema);
