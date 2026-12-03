import { createClient } from "@/server/supabase/server";
import { getLibrary } from "@/features/subjects";
import type { CompleteOnboardingInput } from "../schemas/onboarding";

type ProfilePreferences = Record<string, unknown>;

function toPreferences(value: unknown): ProfilePreferences {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as ProfilePreferences)
    : {};
}

export async function getOnboardingProfileRepository(userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("school_year,onboarded_at,preferences")
    .eq("id", userId)
    .maybeSingle();

  if (error) throw error;

  const preferences = toPreferences(data?.preferences);
  const selectedSubjectIds = Array.isArray(preferences.selected_subject_ids)
    ? preferences.selected_subject_ids.filter(
        (subjectId): subjectId is string => typeof subjectId === "string",
      )
    : [];

  return {
    schoolYear: data?.school_year ?? null,
    onboardedAt: data?.onboarded_at ?? null,
    selectedSubjectIds,
  };
}

export async function completeOnboardingRepository(
  userId: string,
  input: CompleteOnboardingInput,
) {
  const library = await getLibrary(userId);
  const availableSubjectIds = new Set(
    library.subjects.map((subject) => subject.id),
  );
  if (input.selectedSubjectIds.some((id) => !availableSubjectIds.has(id))) {
    throw new Error("One or more selected subjects are no longer available.");
  }

  const supabase = await createClient();
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("preferences")
    .eq("id", userId)
    .maybeSingle();

  if (profileError) throw profileError;
  if (!profile) throw new Error("Your profile could not be found.");

  const preferences = toPreferences(profile.preferences);
  const { error } = await supabase
    .from("profiles")
    .update({
      school_year: input.schoolYear,
      onboarded_at: new Date().toISOString(),
      preferences: {
        ...preferences,
        selected_subject_ids: input.selectedSubjectIds,
      },
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId)
    .select("id")
    .single();

  if (error) throw error;

  return {
    subjectId: input.selectedSubjectIds[0],
  };
}
