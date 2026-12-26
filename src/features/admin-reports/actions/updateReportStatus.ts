"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/server/supabase/server";
import {
  ADMIN_ACTION_REAUTH_WINDOW_SECONDS,
  isRecentlyAuthenticated,
} from "@/features/auth/lib/session-security";
import type { Result } from "@/shared/lib/result";
import { log } from "@/shared/lib/logger";
import {
  getAdminRoleRepository,
  updateAdminReportStatusRepository,
} from "../repositories/adminReportsRepository";
import { updateReportStatusSchema } from "../schemas/adminReport";

export async function updateReportStatusAction(
  input: unknown,
): Promise<Result<null>> {
  const parsed = updateReportStatusSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: "Choose a valid report status.",
      },
    };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getClaims();
    if (error) throw error;

    const userId = data?.claims?.sub;
    if (typeof userId !== "string" || !userId) {
      return {
        ok: false,
        error: {
          code: "UNAUTHENTICATED",
          message: "Please sign in again.",
        },
      };
    }

    if (!(await getAdminRoleRepository(userId))) {
      return {
        ok: false,
        error: {
          code: "FORBIDDEN",
          message: "Administrator access is required.",
        },
      };
    }

    if (
      !isRecentlyAuthenticated(
        data.claims?.auth_time,
        ADMIN_ACTION_REAUTH_WINDOW_SECONDS,
      )
    ) {
      return {
        ok: false,
        error: {
          code: "FORBIDDEN",
          message:
            "For administrator actions, sign out and sign back in before continuing.",
        },
      };
    }

    await updateAdminReportStatusRepository(
      parsed.data.reportId,
      parsed.data.status,
    );
    revalidatePath("/admin/reports");
    revalidatePath("/generate");
    return { ok: true, value: null };
  } catch (error) {
    log("error", "question-report.review-failed", {
      error: error instanceof Error ? error.message : "Unknown error",
    });
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "Could not update this report. Please try again.",
      },
    };
  }
}
