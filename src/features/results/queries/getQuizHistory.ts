import { getQuizHistoryRepository } from "../repositories/historyRepository";

export async function getQuizHistory(userId: string) {
  return getQuizHistoryRepository(userId);
}
