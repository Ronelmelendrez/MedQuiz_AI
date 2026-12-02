import { getQuizConfigsRepository } from "../repositories/quiz-configRepository";

export async function getQuizConfigs(userId: string) {
  return getQuizConfigsRepository(userId);
}
