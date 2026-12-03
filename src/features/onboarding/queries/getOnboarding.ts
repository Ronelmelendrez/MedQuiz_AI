import { getLibrary } from "@/features/subjects";
import { getOnboardingProfileRepository } from "../repositories/onboardingRepository";

export async function getOnboarding(userId: string) {
  const [profile, library] = await Promise.all([
    getOnboardingProfileRepository(userId),
    getLibrary(userId),
  ]);
  const availableSubjectIds = new Set(
    library.subjects.map((subject) => subject.id),
  );

  return {
    ...profile,
    subjects: library.subjects,
    selectedSubjectIds: profile.selectedSubjectIds.filter((id) =>
      availableSubjectIds.has(id),
    ),
  };
}
