export const analyticsPolicy = Object.freeze({
  activityDays: 30,
  transitionDays: 7,
  minimumTransitionLearners: 20,
  reviewBelowPercent: 70,
});

function percentage(count, total) {
  return total > 0 ? Math.round(count * 1000 / total) / 10 : null;
}

export function toCourseAnalytics({ course, lessons, rows, asOf }) {
  const countsByLesson = new Map(rows.map(row => [row._id, row]));
  const summary = countsByLesson.get(null);
  const startedLearners = summary?.learners ?? 0;

  return {
    courseId: String(course._id),
    courseTitle: course.title,
    asOf: asOf.toISOString(),
    policy: analyticsPolicy,
    summary: {
      startedLearners,
      activeLearners: summary?.active ?? 0,
      averageProgressPercent: percentage(summary?.completed ?? 0, startedLearners * lessons.length),
    },
    lessons: lessons.map((lesson, index) => {
      const completedLearners = countsByLesson.get(String(lesson._id))?.completed ?? 0;
      const previous = lessons[index - 1];
      const previousCounts = previous && countsByLesson.get(String(previous._id));
      const eligibleLearners = previousCounts?.eligible ?? 0;
      const advancedLearners = previousCounts?.advanced ?? 0;
      const ratePercent = percentage(advancedLearners, eligibleLearners);
      return {
        lessonId: String(lesson._id),
        title: lesson.title,
        sectionTitle: lesson.sectionTitle,
        completedLearners,
        completionPercent: percentage(completedLearners, startedLearners),
        transition: previous ? {
          eligibleLearners,
          advancedLearners,
          ratePercent,
          reviewSuggested: eligibleLearners >= analyticsPolicy.minimumTransitionLearners
            && ratePercent < analyticsPolicy.reviewBelowPercent,
        } : null,
      };
    }),
  };
}
