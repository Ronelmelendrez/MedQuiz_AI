import { getMaterialOutlinesRepository } from "../repositories/materialRepository";

export async function getOutlines(userId: string) {
  return getMaterialOutlinesRepository(userId);
}
