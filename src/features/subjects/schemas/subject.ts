import { z } from "zod";

export const createTopicSchema = z.object({
  subjectId: z.string().uuid(),
  name: z
    .string()
    .trim()
    .min(2, "Topic name must be at least 2 characters")
    .max(80, "Topic name must be 80 characters or fewer"),
});

export type CreateTopicInput = z.infer<typeof createTopicSchema>;

export type Subject = {
  id: string;
  name: string;
  slug: string;
  isSystem: boolean;
};

export type Topic = {
  id: string;
  subjectId: string;
  name: string;
};

export type SubjectOverview = Subject & {
  topicCount: number;
  materialCount: number;
  readyCount: number;
  lastActivity: string | null;
};

export type TopicOverview = Topic & {
  materialCount: number;
  readyCount: number;
  processingCount: number;
  lastActivity: string | null;
  lastQuizAt: string | null;
};

export const createSubjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Subject name must be at least 2 characters")
    .max(60, "Subject name must be 60 characters or fewer"),
});

export const renameSubjectSchema = z.object({
  subjectId: z.string().uuid(),
  name: z
    .string()
    .trim()
    .min(1, "Subject name is required.")
    .max(60, "Subject name must be 60 characters or fewer."),
});

export const deleteSubjectSchema = z.object({
  subjectId: z.string().uuid(),
  confirmed: z.boolean().default(false),
});

export type RenameSubjectInput = z.infer<typeof renameSubjectSchema>;

export const renameTopicSchema = z.object({
  topicId: z.string().uuid(),
  name: z
    .string()
    .trim()
    .min(2, "Topic name must be at least 2 characters")
    .max(80, "Topic name must be 80 characters or fewer"),
});

export const deleteTopicSchema = z.object({
  topicId: z.string().uuid(),
  destinationTopicId: z.string().uuid().optional(),
});
