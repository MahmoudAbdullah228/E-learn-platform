export function createLearningStreakController({ service }) {
  return Object.freeze({
    async getStreak(request, response) {
      const streak = await service.getStreak(request.auth, request.validatedQuery.timezone);
      response.json({ data: { streak } });
    },

    async updateGoal(request, response) {
      const streak = await service.updateGoal(request.auth, request.validatedBody.dailyGoalMinutes, request.validatedQuery.timezone);
      response.json({ data: { streak } });
    },
  });
}
