import { createTopicSchema, type CreateTopicInput } from "../schemas/subject";

export function normalizeTopicInput(input: unknown) {
  return createTopicSchema.safeParse(input);
}

export function isDuplicateTopic(
  topics: Array<{ subjectId: string; name: string }>,
  input: CreateTopicInput,
) {
  const normalizedName = input.name.trim().toLowerCase();

  return topics.some(
    (topic) =>
      topic.subjectId === input.subjectId &&
      topic.name.trim().toLowerCase() === normalizedName,
  );
}
