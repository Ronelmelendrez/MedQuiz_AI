import { areChoiceSetsEqual } from "@/shared/lib/answer-matching";

type TopicAccuracyItem = {
  topic: string | null;
  selected: string[] | null;
  correct: string[];
};

export function buildTopicAccuracy(items: TopicAccuracyItem[]) {
  const countsByTopic = new Map<string, { correct: number; total: number }>();

  for (const item of items) {
    const topic = item.topic?.trim() || "Uncategorized";
    const counts = countsByTopic.get(topic) ?? { correct: 0, total: 0 };
    counts.total += 1;
    if (areChoiceSetsEqual(item.selected, item.correct)) counts.correct += 1;
    countsByTopic.set(topic, counts);
  }

  return Array.from(countsByTopic.entries())
    .map(([topic, counts]) => ({
      topic,
      correct: counts.correct,
      total: counts.total,
      missed: counts.total - counts.correct,
      score: Math.round((counts.correct / counts.total) * 100),
    }))
    .sort((a, b) => a.score - b.score || a.topic.localeCompare(b.topic));
}
