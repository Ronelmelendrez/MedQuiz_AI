import { getLibraryRepository } from "../repositories/subjectRepository";

export async function getLibrary(userId: string) {
  return getLibraryRepository(userId);
}
