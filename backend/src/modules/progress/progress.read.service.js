import { Lesson } from '../../models/Lesson.js';
import { LessonProgress } from '../../models/LessonProgress.js';
import { Section } from '../../models/Section.js';
import { toProgressSummary } from './progress.presenter.js';

const fallbackLessonDurationSeconds = 10 * 60;

const estimatedLessonSeconds = duration => ({ $let: {
  vars: { seconds: { $convert: { input: duration, to: 'long', onError: 0, onNull: 0 } } },
  in: { $toDecimal: { $cond: [{ $and: [
    { $gt: ['$$seconds', 0] },
    { $lte: ['$$seconds', Number.MAX_SAFE_INTEGER] },
    { $eq: ['$$seconds', duration] },
  ] }, '$$seconds', fallbackLessonDurationSeconds] } },
} });

// All queries belong to the caller's snapshot; orphan/foreign progress never contributes.
export async function readProgressSummaries({ enrollments, session }) {
  if (enrollments.length === 0) return new Map();
  const totals = await Section.aggregate([
    { $match: { courseId: { $in: enrollments.map(e => e.courseId) } } },
    { $lookup: { from: Lesson.collection.name, localField: '_id', foreignField: 'sectionId',
      pipeline: [{ $group: { _id: null, count: { $sum: 1 },
        duration: { $sum: estimatedLessonSeconds('$durationSeconds') } } }], as: 'totals' } },
    { $group: { _id: '$courseId',
      totalLessons: { $sum: { $arrayElemAt: ['$totals.count', 0] } },
      totalDurationSeconds: { $sum: { $arrayElemAt: ['$totals.duration', 0] } },
    } },
  ]).session(session);
  const completions = await LessonProgress.aggregate([
    { $match: { enrollmentId: { $in: enrollments.map(e => e._id) }, completedAt: { $ne: null } } },
    { $lookup: { from: Lesson.collection.name, localField: 'lessonId', foreignField: '_id', as: 'lesson' } },
    { $unwind: '$lesson' },
    { $lookup: { from: Section.collection.name, localField: 'lesson.sectionId', foreignField: '_id', as: 'section' } },
    { $unwind: '$section' },
    { $group: { _id: { enrollmentId: '$enrollmentId', courseId: '$section.courseId' },
      completedLessons: { $sum: 1 }, completedAt: { $max: '$completedAt' },
      completedDurationSeconds: { $sum: estimatedLessonSeconds('$lesson.durationSeconds') },
    } },
  ]).session(session);
  const totalByCourse = new Map(totals.map(row => [String(row._id), row]));
  const completedByCourseEnrollment = new Map(completions.map(row =>
    [`${row._id.enrollmentId}:${row._id.courseId}`, row]));
  return new Map(enrollments.map(enrollment => {
    const completed = completedByCourseEnrollment.get(`${enrollment._id}:${enrollment.courseId}`);
    const total = totalByCourse.get(String(enrollment.courseId));
    return [String(enrollment._id), toProgressSummary({
      totalLessons: total?.totalLessons ?? 0,
      totalDurationSeconds: BigInt(total?.totalDurationSeconds?.toString() ?? '0'),
      completedDurationSeconds: BigInt(completed?.completedDurationSeconds?.toString() ?? '0'),
      completedLessons: completed?.completedLessons ?? 0, completedAt: completed?.completedAt ?? null,
    })];
  }));
}
