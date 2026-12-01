import { Enrollment } from '../../models/Enrollment.js';
import { Lesson } from '../../models/Lesson.js';
import { LessonProgress } from '../../models/LessonProgress.js';
import { Section } from '../../models/Section.js';
import { analyticsPolicy } from './instructorAnalytics.presenter.js';

const dayMs = 86_400_000;
const reportTimeoutMs = 5000;

export function readReportLessons({ courseId, session }) {
  return Section.aggregate([
    { $match: { courseId } },
    { $sort: { position: 1, _id: 1 } },
    { $lookup: { from: Lesson.collection.name, localField: '_id', foreignField: 'sectionId',
      pipeline: [{ $sort: { position: 1, _id: 1 } }, { $project: { title: 1 } }], as: 'lessons' } },
    { $unwind: '$lessons' },
    { $project: { _id: '$lessons._id', title: '$lessons.title', sectionTitle: '$title' } },
  ]).session(session).option({ maxTimeMS: reportTimeoutMs });
}

export function readReportCounts({ courseId, lessons, asOf, session }) {
  if (!lessons.length) return [];
  const activeSince = new Date(asOf.getTime() - analyticsPolicy.activityDays * dayMs);
  const matureBy = new Date(asOf.getTime() - analyticsPolicy.transitionDays * dayMs);
  const lessonIds = lessons.map(lesson => lesson._id);

  // Group projected contributions in MongoDB. No learner IDs or raw progress leave the database.
  return Enrollment.aggregate([
    { $match: { courseId, status: 'active' } },
    { $project: { _id: 1 } },
    { $lookup: { from: LessonProgress.collection.name, localField: '_id', foreignField: 'enrollmentId',
      pipeline: [
        { $match: { lessonId: { $in: lessonIds }, completedAt: { $type: 'date', $lte: asOf } } },
        { $project: { _id: 0, lessonId: 1, completedAt: 1 } },
      ], as: 'progress' } },
    { $match: { 'progress.0': { $exists: true } } },
    { $project: { contributions: { $concatArrays: [
      [{ id: null, learners: 1, completed: { $size: '$progress' },
        active: { $cond: [{ $gte: [{ $max: '$progress.completedAt' }, activeSince] }, 1, 0] } }],
      { $map: { input: '$progress', as: 'lesson', in: {
        $let: { vars: { next: { $arrayElemAt: [lessonIds,
          { $add: [{ $indexOfArray: [lessonIds, '$$lesson.lessonId'] }, 1] }] } },
          in: {
            id: { $toString: '$$lesson.lessonId' }, completed: 1,
            eligible: { $cond: [{ $lte: ['$$lesson.completedAt', matureBy] }, 1, 0] },
            advanced: { $cond: [{ $and: [
              { $lte: ['$$lesson.completedAt', matureBy] },
              { $in: [{ $ifNull: ['$$next', null] }, '$progress.lessonId'] },
            ] }, 1, 0] },
          },
        },
      } } },
    ] } } },
    { $unwind: '$contributions' },
    { $group: { _id: '$contributions.id', learners: { $sum: '$contributions.learners' },
      active: { $sum: '$contributions.active' }, completed: { $sum: '$contributions.completed' },
      eligible: { $sum: '$contributions.eligible' }, advanced: { $sum: '$contributions.advanced' } } },
  ]).session(session).option({ maxTimeMS: reportTimeoutMs, allowDiskUse: true });
}
