"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/server/supabase/server";
import type { AppError, Result } from "@/shared/lib/result";
import type { Subject } from "../schemas/subject";
import { renameSubjectSchema } from "../schemas/subject";
import {
  getSubjectForMutationRepository,
  getSubjectNamesRepository,
  renameSubjectRepository,
} from "../repositories/subjectRepository";
import {
  getDatabaseErrorInfo,
  isDuplicateSubjectName,
  isSubjectNameUniqueViolation,
} from "../services/subject";

function failure(
  subjectId: string | null,
  userId: string | null,
  error: AppError,
): Result<Subject> {
  console.info("subject.rename", {
    subjectId,
    userId,
    code: error.code,
  });
  return { ok: false, error };
}

export async function renameSubjectAction(
  input: unknown,
): Promise<Result<Subject>> {
  const parsed = renameSubjectSchema.safeParse(input);
  if (!parsed.success) {
    return failure(null, null, {
      code: "VALIDATION",
      message: parsed.error.issues[0]?.message ?? "Invalid subject name.",
    });
  }

  const { subjectId, name } = parsed.data;
  let userId: string | null = null;

  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getClaims();
    userId =
      typeof authData?.claims?.sub === "string" ? authData.claims.sub : null;

    if (!userId) {
      return failure(subjectId, null, {
        code: "UNAUTHENTICATED",
        message: "Please sign in again.",
      });
    }

    const subject = await getSubjectForMutationRepository(supabase, subjectId);
    if (!subject) {
      return failure(subjectId, userId, {
        code: "NOT_FOUND",
        message: "Subject not found.",
      });
    }
    if (subject.is_system) {
      return failure(subjectId, userId, {
        code: "SUBJECT_PROTECTED",
        message: "Predefined subjects cannot be renamed.",
      });
    }
    if (subject.user_id !== userId) {
      return failure(subjectId, userId, {
        code: "NOT_FOUND",
        message: "Subject not found.",
      });
    }

    const existingNames = await getSubjectNamesRepository(supabase, userId);
    if (isDuplicateSubjectName(existingNames, name, subjectId)) {
      return failure(subjectId, userId, {
        code: "SUBJECT_NAME_EXISTS",
        message: "A subject with that name already exists.",
      });
    }

    const renamed = await renameSubjectRepository(
      supabase,
      subjectId,
      userId,
      name,
    );
    if (!renamed) {
      return failure(subjectId, userId, {
        code: "NOT_FOUND",
        message: "Subject not found.",
      });
    }

    revalidatePath("/library");
    revalidatePath("/subjects");
    revalidatePath("/subjects/[slug]", "layout");
    revalidatePath("/history");
    revalidatePath("/generate");

    console.info("subject.rename", {
      subjectId,
      userId,
      code: "SUBJECT_RENAMED",
    });
    return {
      ok: true,
      value: {
        id: renamed.id,
        name: renamed.name,
        slug: renamed.slug,
        isSystem: renamed.is_system,
      },
    };
  } catch (error) {
    const info = getDatabaseErrorInfo(error);
    if (isSubjectNameUniqueViolation(info)) {
      return failure(subjectId, userId, {
        code: "SUBJECT_NAME_EXISTS",
        message: "A subject with that name already exists.",
      });
    }

    return failure(subjectId, userId, {
      code: "INTERNAL",
      message: "Could not rename the subject. Please try again.",
    });
  }
}
