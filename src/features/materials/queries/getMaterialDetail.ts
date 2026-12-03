import { getMaterialDetailRepository } from "../repositories/materialRepository";

export async function getMaterialDetail(userId: string, materialId: string) {
  return getMaterialDetailRepository(userId, materialId);
}
