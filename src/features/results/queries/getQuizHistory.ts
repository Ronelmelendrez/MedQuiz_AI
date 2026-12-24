import {
  getQuizHistoryRepository,
  type QuizHistoryFilters,
} from "../repositories/historyRepository";

export async function getQuizHistory(
  userId: string,
  params?: {
    limit?: number;
    cursor?: string;
    decodedCursor?: { startedAt: string; id: string } | null;
    filters?: QuizHistoryFilters;
  },
) {
  return getQuizHistoryRepository(userId, params);
}
