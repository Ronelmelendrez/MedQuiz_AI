import { getQuizHistoryRepository } from "../repositories/historyRepository";

export async function getQuizHistory(
  userId: string,
  params?: {
    limit?: number;
    cursor?: string;
    decodedCursor?: { startedAt: string; id: string } | null;
  },
) {
  return getQuizHistoryRepository(userId, params);
}
