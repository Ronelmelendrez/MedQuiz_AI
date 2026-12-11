"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { z } from "zod";
import { startExamAction } from "@/features/exam-session";
import { createClient } from "@/shared/lib/supabase/client";
import { notify } from "@/shared/ui/toast";

const materialUpdateSchema = z.object({
  id: z.string().uuid(),
  file_name: z.string(),
  status: z.enum(["uploaded", "parsing", "ready", "failed"]),
});

const generationUpdateSchema = z.object({
  id: z.string().uuid(),
  config_id: z.string().uuid(),
  status: z.enum(["queued", "running", "completed", "failed", "cancelled"]),
});

export function RealtimeNotifications({ userId }: { userId: string }) {
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  const router = useRouter();
  pathnameRef.current = pathname;

  useEffect(() => {
    const supabase = createClient();
    const notifiedMaterialIds = new Set<string>();
    const notifiedGenerationIds = new Set<string>();
    let hasReportedConnectionIssue = false;

    const channel = supabase
      .channel(`app-notifications:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "materials",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const parsed = materialUpdateSchema.safeParse(payload.new);
          if (
            !parsed.success ||
            parsed.data.status !== "ready" ||
            notifiedMaterialIds.has(parsed.data.id)
          ) {
            return;
          }

          notifiedMaterialIds.add(parsed.data.id);
          if (
            pathnameRef.current.startsWith("/library") ||
            pathnameRef.current.startsWith("/subjects")
          )
            return;
          notify.success(`${parsed.data.file_name} is ready.`);
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "generation_jobs",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const parsed = generationUpdateSchema.safeParse(payload.new);
          if (
            !parsed.success ||
            parsed.data.status !== "completed" ||
            notifiedGenerationIds.has(parsed.data.id)
          ) {
            return;
          }

          notifiedGenerationIds.add(parsed.data.id);
          if (pathnameRef.current === "/generate") return;
          notify.success("Your quiz is ready.", {
            label: "Start quiz",
            onClick: () =>
              startExamFromNotification(
                parsed.data.config_id,
                parsed.data.id,
                (href) => router.push(href),
              ),
          });
        },
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          hasReportedConnectionIssue = false;
          return;
        }
        if (
          (status === "CHANNEL_ERROR" || status === "TIMED_OUT") &&
          !hasReportedConnectionIssue
        ) {
          hasReportedConnectionIssue = true;
          notify.error(
            "Live notifications could not connect. Refresh to check for updates.",
          );
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [router, userId]);

  return null;
}

async function startExamFromNotification(
  configId: string,
  jobId: string,
  push: (href: string) => void,
) {
  try {
    const result = await startExamAction(configId, jobId);
    if (!result.ok) {
      notify.error(result.error);
      return;
    }
    push(`/exam/${result.value}`);
  } catch (error) {
    notify.error(
      error instanceof Error ? error.message : "Could not start the quiz.",
    );
  }
}
