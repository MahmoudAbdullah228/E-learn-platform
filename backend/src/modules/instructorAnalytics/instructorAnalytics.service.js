import mongoose from 'mongoose';

import { Course } from '../../models/Course.js';
import { ApiError } from '../../utils/ApiError.js';
import { toCourseAnalytics } from './instructorAnalytics.presenter.js';
import { readReportCounts, readReportLessons } from './instructorAnalytics.read.js';

export function createInstructorAnalyticsService({ clock = () => new Date() } = {}) {
  return Object.freeze({
    async readCourse({ instructorId, courseId }) {
      const asOf = clock();
      return mongoose.connection.transaction(async session => {
        const course = await Course.findOne({ _id: courseId, instructorId, status: 'published' })
          .select('title').session(session).lean().maxTimeMS(5000);
        if (!course) throw new ApiError(404, 'COURSE_NOT_FOUND', 'Course was not found');
        const lessons = await readReportLessons({ courseId: course._id, session });
        const rows = await readReportCounts({ courseId: course._id, lessons, asOf, session });
        return toCourseAnalytics({ course, lessons, rows, asOf });
      }, { readConcern: { level: 'snapshot' } });
    },
  });
}
