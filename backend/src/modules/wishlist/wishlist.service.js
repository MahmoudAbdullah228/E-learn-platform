import mongoose from 'mongoose';

import { Course } from '../../models/Course.js';
import { SavedCourse } from '../../models/SavedCourse.js';
import { ApiError } from '../../utils/ApiError.js';
import { toPagination } from '../../utils/pagination.js';
import { toCourseSummaries } from '../catalog/catalog.service.js';
import { publicCourseFilter } from '../courses/courseAccess.policy.js';

export function createWishlistService({ mediaProvider }) {
  return Object.freeze({
    async list({ studentId, page, limit }) {
      return mongoose.connection.transaction(async session => {
        const filter = { studentId };
        const saved = await SavedCourse.find(filter).select('courseId createdAt')
          .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).session(session).lean();
        const total = await SavedCourse.countDocuments(filter).session(session);
        const courses = await Course.find(publicCourseFilter({ _id: { $in: saved.map(item => item.courseId) } }))
          .session(session).lean();
        const summaries = await toCourseSummaries(courses, mediaProvider, session);
        const byCourse = new Map(summaries.map(course => [course.id, course]));
        return {
          items: saved.map(item => ({ courseId: String(item.courseId), savedAt: item.createdAt,
            course: byCourse.get(String(item.courseId)) ?? null })),
          pagination: toPagination({ page, limit }, total),
        };
      }, { readConcern: { level: 'snapshot' } });
    },
    async status({ studentId, courseIds }) {
      const saved = await SavedCourse.find({ studentId, courseId: { $in: courseIds } }).select('courseId').lean();
      return { savedCourseIds: saved.map(item => String(item.courseId)) };
    },
    async save({ studentId, courseId }) {
      const filter = { studentId, courseId };
      if (!await SavedCourse.exists(filter)) {
        if (!await Course.exists(publicCourseFilter({ _id: courseId }))) {
          throw new ApiError(404, 'COURSE_NOT_FOUND', 'This course is no longer available to save');
        }
        try {
          await SavedCourse.updateOne(filter, { $setOnInsert: filter }, { upsert: true });
        } catch (error) {
          if (error?.code !== 11000 || !await SavedCourse.exists(filter)) throw error;
        }
      }
      return { courseId, saved: true };
    },
    async remove({ studentId, courseId }) {
      await SavedCourse.deleteOne({ studentId, courseId });
      return { courseId, saved: false };
    },
  });
}
