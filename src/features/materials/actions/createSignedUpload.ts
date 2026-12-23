"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Result } from "@/shared/lib/result";
import { createClient } from "@/server/supabase/server";
import { materialUploadSchema } from "../schemas/material";

const createSignedUploadInputSchema = materialUploadSchema.extend({
  requestId: z.string().uuid(),
});

const createUploadJobResultSchema = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    material_id: z.string().uuid(),
    job_id: z.string().uuid(),
    storage_path: z.string().min(1),
  }),
  z.object({
    ok: z.literal(false),
    code: z.string(),
    message: z.string(),
  }),
]);

export type SignedMaterialUpload = {
  materialId: string;
  jobId: string;
  path: string;
  token: string;
  signedUrl: string;
  alreadyUploaded: boolean;
};

export async function createSignedMaterialUploadAction(
  input: unknown,
): Promise<Result<SignedMaterialUpload>> {
  const parsed = createSignedUploadInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: parsed.error.issues[0]?.message ?? "Invalid material",
      },
    };
  }

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;

  if (!userId) {
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Please sign in again." },
    };
  }

  const extension = parsed.data.fileName.split(".").pop()?.toLowerCase();
  const requestedFolder = parsed.data.topicId ?? "no-topic";
  const requestedPath = `${userId}/${requestedFolder}/${parsed.data.requestId}.${extension}`;
  const { data: jobData, error: jobError } = parsed.data.topicId
    ? await supabase.rpc("create_material_upload_job", {
        p_request_id: parsed.data.requestId,
        p_topic_id: parsed.data.topicId,
        p_file_name: parsed.data.fileName,
        p_content_type: parsed.data.contentType,
        p_byte_size: parsed.data.byteSize,
        p_storage_path: requestedPath,
      })
    : await supabase.rpc("create_unassigned_material_upload_job", {
        p_request_id: parsed.data.requestId,
        p_subject_id: parsed.data.subjectId,
        p_file_name: parsed.data.fileName,
        p_content_type: parsed.data.contentType,
        p_byte_size: parsed.data.byteSize,
        p_storage_path: requestedPath,
      });

  if (jobError) {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "Could not create the durable upload job.",
      },
    };
  }

  const jobResult = createUploadJobResultSchema.safeParse(jobData);
  if (!jobResult.success) {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "The upload job returned an invalid response.",
      },
    };
  }

  if (!jobResult.data.ok) {
    return {
      ok: false,
      error: {
        code:
          jobResult.data.code === "NOT_FOUND"
            ? "NOT_FOUND"
            : jobResult.data.code === "VALIDATION"
              ? "VALIDATION"
              : "INTERNAL",
        message: jobResult.data.message,
      },
    };
  }

  const fileName = jobResult.data.storage_path.split("/").pop();
  const folder = jobResult.data.storage_path.split("/").slice(0, -1).join("/");
  if (!fileName) {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "The upload job returned an invalid storage path.",
      },
    };
  }

  const { data: existingFiles, error: listError } = await supabase.storage
    .from("medquiz-materials")
    .list(folder, { limit: 100, search: fileName });
  if (listError) {
    return {
      ok: false,
      error: {
        code: "INTERNAL",
        message: "Could not verify whether the file was already uploaded.",
      },
    };
  }
  const alreadyUploaded = existingFiles.some((file) => file.name === fileName);

  let token = "";
  let signedUrl = "";
  if (!alreadyUploaded) {
    const { data: signedUpload, error: signedUploadError } =
      await supabase.storage
        .from("medquiz-materials")
        .createSignedUploadUrl(jobResult.data.storage_path);

    if (signedUploadError || !signedUpload) {
      const { error: failureError } = await supabase.rpc(
        "fail_material_upload",
        {
          p_material_id: jobResult.data.material_id,
        },
      );
      return {
        ok: false,
        error: {
          code: "INTERNAL",
          message: failureError
            ? "Could not create a signed upload URL or record its failure."
            : "Could not create a signed upload URL. Try again.",
        },
      };
    }

    token = signedUpload.token;
    signedUrl = signedUpload.signedUrl;
  }

  revalidatePath("/library");
  revalidatePath("/subjects/[slug]", "layout");
  return {
    ok: true,
    value: {
      materialId: jobResult.data.material_id,
      jobId: jobResult.data.job_id,
      path: jobResult.data.storage_path,
      token,
      signedUrl,
      alreadyUploaded,
    },
  };
}
