import { User } from '../../models/User.js';
import { ApiError } from '../../utils/ApiError.js';
import { presentLearningStreak, recordStudyCompletion } from './learningStreak.policy.js';

export async function recordFirstLessonCompletion({ user, completedAt, session, timezone }) {
  const streak = recordStudyCompletion(user.learningStreak, completedAt, timezone);
  await User.updateOne({ _id: user._id }, { $set: { learningStreak: streak } },
    { session, runValidators: true, timestamps: false });
  return presentLearningStreak(streak, completedAt);
}

export function createLearningStreakService({ clock = () => new Date() } = {}) {
  const activeStudent = auth => ({ _id: auth.userId, tokenVersion: auth.tokenVersion,
    status: 'active', emailVerifiedAt: { $ne: null }, roles: 'student' });

  function presentStudent(user, timezone) {
    if (!user) throw new ApiError(401, 'AUTHENTICATION_REQUIRED', 'Authentication is required');
    return presentLearningStreak(user.learningStreak, clock(), timezone);
  }

  return Object.freeze({
    async getStreak(auth, timezone) {
      return presentStudent(await User.findOne(activeStudent(auth)).select('learningStreak').lean(), timezone);
    },
    async updateGoal(auth, dailyGoalMinutes, timezone) {
      const user = await User.findOneAndUpdate(activeStudent(auth),
        { $set: { 'learningStreak.dailyGoalMinutes': dailyGoalMinutes } },
        { returnDocument: 'after', runValidators: true, timestamps: false }).select('learningStreak').lean();
      return presentStudent(user, timezone);
    },
  });
}
