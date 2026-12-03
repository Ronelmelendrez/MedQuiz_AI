import { z } from "zod";

export const SCHOOL_YEAR_OPTIONS = [
  "Pre-med",
  "Year 1",
  "Year 2",
  "Year 3",
  "Year 4",
  "Year 5",
  "Year 6+",
  "Internship / residency",
  "Other",
] as const;

export const completeOnboardingSchema = z.object({
  schoolYear: z.enum(SCHOOL_YEAR_OPTIONS),
  selectedSubjectIds: z
    .array(z.string().uuid())
    .min(1, "Select at least one subject.")
    .max(50, "Select no more than 50 subjects.")
    .refine(
      (subjectIds) => new Set(subjectIds).size === subjectIds.length,
      "Each subject can only be selected once.",
    ),
});

export type CompleteOnboardingInput = z.infer<typeof completeOnboardingSchema>;
