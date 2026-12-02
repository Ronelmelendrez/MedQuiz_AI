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
  isSystem: boolean;
};

export type Topic = {
  id: string;
  subjectId: string;
  name: string;
};
