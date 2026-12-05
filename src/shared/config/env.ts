import { z } from "zod";

const envSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  AI_API_KEY: z.string().optional(),
  AI_BASE_URL: z
    .string()
    .url()
    .optional()
    .default("https://api.groq.com/openai/v1"),
  AI_MODEL: z.string().optional().default("openai/gpt-oss-120b"),
  AI_OUTLINE_MODEL: z.string().optional().default("openai/gpt-oss-20b"),
  AI_VISION_MODEL: z.string().optional().default("qwen/qwen3.8-27b"),
});

const parsed = envSchema.safeParse({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  AI_API_KEY: process.env.AI_API_KEY,
  AI_BASE_URL: process.env.AI_BASE_URL,
  AI_MODEL: process.env.AI_MODEL,
  AI_OUTLINE_MODEL: process.env.AI_OUTLINE_MODEL,
  AI_VISION_MODEL: process.env.AI_VISION_MODEL,
});

export const hasEnvVars = parsed.success;

export function getPublicEnv() {
  if (!parsed.success) {
    throw new Error(
      "Missing required environment variables: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    );
  }

  return parsed.data;
}
