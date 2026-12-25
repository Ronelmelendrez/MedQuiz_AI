"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/server/supabase/server";
import type { AppError, Result } from "@/shared/lib/result";
import { deleteSubjectSchema } from "../schemas/subject";
import {
  countSubjectMaterialsRepository,
  countSubjectQuizConfigsRepository,
  countSubjectTopicsRepository,
  deleteSubjectRepository,
  getSubjectForMutationRepository,
} from "../repositories/subjectRepository";
import {
  getDatabaseErrorInfo,
  getSubjectDeleteBlocker,
} from "../services/subject";

type DeleteSubjectValue = { deleted: true };

function failure(
  subjectId: string | null,
  userId: string | null,
  error: AppError,
): Result<DeleteSubjectValue> {
  console.info("subject.delete", {
    subjectId,
    userId,
    code: error.code,
  });
  return { ok: false, error };
}

export async function deleteSubjectAction(
  input: unknown,
): Promise<Result<DeleteSubjectValue>> {
  const parsed = deleteSubjectSchema.safeParse(input);
  if (!parsed.success) {
    return failure(null, null, {
      code: "VALIDATION",
      message: "Invalid subject.",
    });
  }

  const { subjectId, confirmed } = parsed.data;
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
        message: "Predefined subjects cannot be deleted.",
      });
    }
    if (subject.user_id !== userId) {
      return failure(subjectId, userId, {
        code: "NOT_FOUND",
        message: "Subject not found.",
      });
    }

    const [materialCount, quizConfigCount, topicCount] = await Promise.all([
      countSubjectMaterialsRepository(supabase, subjectId),
      countSubjectQuizConfigsRepository(supabase, subjectId),
      countSubjectTopicsRepository(supabase, subjectId),
    ]);
    const blocker = getSubjectDeleteBlocker(materialCount, quizConfigCount);
    if (blocker) {
      return failure(subjectId, userId, blocker);
    }

    if (!confirmed) {
      return failure(subjectId, userId, {
        code: "SUBJECT_CONFIRMATION_REQUIRED",
        message: "Confirm the deletion of this empty subject.",
        count: topicCount,
      });
    }

    const deleted = await deleteSubjectRepository(supabase, subjectId, userId);
    if (!deleted) {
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

    console.info("subject.delete", {
      subjectId,
      userId,
      code: "SUBJECT_DELETED",
    });
    return { ok: true, value: { deleted: true } };
  } catch (error) {
    const info = getDatabaseErrorInfo(error);
    if (
      info.code === "23503" &&
      info.constraint === "materials_subject_id_fkey"
    ) {
      let count = 1;
      try {
        count = Math.max(
          await countSubjectMaterialsRepository(
            await createClient(),
            subjectId,
          ),
          1,
        );
      } catch (countError) {
        const countInfo = getDatabaseErrorInfo(countError);
        console.error(
          "Could not count materials after subject delete was blocked.",
          {
            subjectId,
            userId,
            code: countInfo.code,
          },
        );
      }
      return failure(subjectId, userId, {
        code: "SUBJECT_HAS_MATERIALS",
        message: "This subject still has materials.",
        count,
      });
    }

    if (
      info.code === "23503" &&
      info.constraint === "quiz_configs_subject_id_fkey"
    ) {
      return failure(subjectId, userId, {
        code: "SUBJECT_HAS_HISTORY",
        message: "This subject has quiz history.",
      });
    }

    return failure(subjectId, userId, {
      code: "INTERNAL",
      message: "Could not delete the subject. Please try again.",
    });
  }
}
