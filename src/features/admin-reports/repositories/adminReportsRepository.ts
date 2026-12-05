import { z } from "zod";
import { createClient } from "@/server/supabase/server";
import { log } from "@/shared/lib/logger";
import type { ReportStatus } from "../schemas/adminReport";

const reportRowSchema = z.object({
  id: z.string().uuid(),
  reason: z.enum(["wrong-answer", "off-source", "unclear", "other"]),
  details: z.string().nullable(),
  status: z.enum(["open", "reviewing", "resolved", "dismissed"]),
  created_at: z.string(),
  updated_at: z.string(),
  question: z.object({
    id: z.string().uuid(),
    stem: z.string(),
    choices: z.array(
      z.object({
        id: z.string(),
        text: z.string(),
      }),
    ),
    correct: z.array(z.string()),
    explanation: z.string(),
    validation_status: z.enum([
      "unvalidated",
      "auto-validated",
      "reported",
      "rejected",
    ]),
    is_source_deleted: z.boolean(),
  }),
});

const reportRowsSchema = z.array(reportRowSchema);

export async function getAdminRoleRepository(userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();

  if (error?.code === "42703") {
    log("warn", "admin.role-migration-pending", {
      column: "profiles.role",
    });
    return false;
  }
  if (error) throw error;
  return data?.role === "admin";
}

export async function getAdminReportsRepository(userId: string) {
  if (!(await getAdminRoleRepository(userId))) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("question_reports")
    .select(
      "id,reason,details,status,created_at,updated_at,question:questions!inner(id,stem,choices,correct,explanation,validation_status,is_source_deleted)",
    )
    .order("created_at", { ascending: false });

  if (error) throw error;

  const parsed = reportRowsSchema.safeParse(data ?? []);
  if (!parsed.success) {
    throw new Error("Report data is incomplete or invalid.");
  }

  return parsed.data.map((report) => ({
    id: report.id,
    reason: report.reason,
    details: report.details,
    status: report.status,
    createdAt: report.created_at,
    updatedAt: report.updated_at,
    question: {
      id: report.question.id,
      stem: report.question.stem,
      choices: report.question.choices,
      correct: report.question.correct,
      explanation: report.question.explanation,
      validationStatus: report.question.validation_status,
      sourceDeleted: report.question.is_source_deleted,
    },
  }));
}

export async function updateAdminReportStatusRepository(
  reportId: string,
  status: ReportStatus,
) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_update_question_report", {
    p_report_id: reportId,
    p_status: status,
  });

  if (error) throw error;
}
