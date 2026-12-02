import { getMaterialsRepository } from "../repositories/materialRepository";

export async function getMaterials(userId: string) {
  return getMaterialsRepository(userId);
}
