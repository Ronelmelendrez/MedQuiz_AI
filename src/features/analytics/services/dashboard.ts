import type { DashboardData, DashboardSourceData } from "../schemas/dashboard";
import { areChoiceSetsEqual } from "@/shared/lib/answer-matching";

type ScoreCounts = {
  correct: number;
  total: number;
};

function accuracy(counts: ScoreCounts) {
  return Math.round((counts.correct / counts.total) * 100);
}

function normalizeTopicName(name: string) {
  return name.trim().toLowerCase();
}

export function buildDashboard(
  source: DashboardSourceData,
  now = new Date(),
): DashboardData {
  const configsById = new Map(
    source.configs.map((config) => [config.id, config]),
  );
  const subjectsById = new Map(
    source.subjects.map((subject) => [subject.id, subject]),
  );
  const topicsById = new Map(source.topics.map((topic) => [topic.id, topic]));
  const topicsByName = new Map(
    source.topics.map((topic) => [
      `${topic.subject_id}:${normalizeTopicName(topic.name)}`,
      topic,
    ]),
  );
  const questionsByJob = new Map<string, DashboardSourceData["questions"]>();

  for (const question of source.questions) {
    const jobQuestions = questionsByJob.get(question.job_id) ?? [];
    jobQuestions.push(question);
    questionsByJob.set(question.job_id, jobQuestions);
  }

  const answersBySession = new Map<string, Map<string, string[] | null>>();
  for (const answer of source.answers) {
    const sessionAnswers = answersBySession.get(answer.session_id) ?? new Map();
    sessionAnswers.set(answer.question_id, answer.selected);
    answersBySession.set(answer.session_id, sessionAnswers);
  }

  const subjectCounts = new Map<string, ScoreCounts>();
  const topicCounts = new Map<
    string,
    ScoreCounts & {
      name: string;
      subjectId: string;
      subjectName: string;
      topicId: string | null;
    }
  >();
  let totalCorrect = 0;
  let totalQuestions = 0;

  for (const session of source.sessions) {
    if (!session.job_id) continue;

    const config = configsById.get(session.config_id);
    if (!config) continue;

    const subject = subjectsById.get(config.subject_id);
    if (!subject) continue;

    const questions = questionsByJob.get(session.job_id) ?? [];
    const sessionAnswers = answersBySession.get(session.id);
    const subjectCount = subjectCounts.get(subject.id) ?? {
      correct: 0,
      total: 0,
    };

    for (const question of questions) {
      const selected = sessionAnswers?.get(question.id);
      const isCorrect = areChoiceSetsEqual(selected ?? null, question.correct);
      const isConfiguredTopic = config.topic_id
        ? topicsById.get(config.topic_id)
        : undefined;
      const matchedTopic =
        question.topic == null
          ? undefined
          : topicsByName.get(
              `${subject.id}:${normalizeTopicName(question.topic)}`,
            );
      const topic = isConfiguredTopic ?? matchedTopic;
      const topicName =
        topic?.name ?? question.topic?.trim() ?? "Uncategorized";
      const topicId = topic?.id ?? null;
      const topicKey =
        topicId ??
        `${subject.id}:${normalizeTopicName(topicName) || "uncategorized"}`;
      const topicCount = topicCounts.get(topicKey) ?? {
        correct: 0,
        total: 0,
        name: topicName,
        subjectId: subject.id,
        subjectName: subject.name,
        topicId,
      };

      totalQuestions += 1;
      subjectCount.total += 1;
      topicCount.total += 1;

      if (isCorrect) {
        totalCorrect += 1;
        subjectCount.correct += 1;
        topicCount.correct += 1;
      }

      topicCounts.set(topicKey, topicCount);
    }

    subjectCounts.set(subject.id, subjectCount);
  }

  const activityStart = new Date(now);
  activityStart.setUTCHours(0, 0, 0, 0);
  activityStart.setUTCDate(activityStart.getUTCDate() - 13);

  const activityCounts = new Map<string, number>();
  for (const session of source.sessions) {
    if (!session.submitted_at) continue;
    const submittedAt = new Date(session.submitted_at);
    if (Number.isNaN(submittedAt.valueOf()) || submittedAt < activityStart) {
      continue;
    }
    const date = submittedAt.toISOString().slice(0, 10);
    activityCounts.set(date, (activityCounts.get(date) ?? 0) + 1);
  }

  const activity = Array.from({ length: 14 }, (_, index) => {
    const date = new Date(activityStart);
    date.setUTCDate(activityStart.getUTCDate() + index);
    const dateKey = date.toISOString().slice(0, 10);
    return {
      date: dateKey,
      weekday: new Intl.DateTimeFormat("en", {
        weekday: "short",
        timeZone: "UTC",
      }).format(date),
      count: activityCounts.get(dateKey) ?? 0,
    };
  });

  const subjects = Array.from(subjectCounts.entries())
    .map(([id, counts]) => ({
      id,
      name: subjectsById.get(id)?.name ?? "Subject",
      accuracy: accuracy(counts),
      questionCount: counts.total,
    }))
    .sort(
      (a, b) => a.accuracy - b.accuracy || b.questionCount - a.questionCount,
    );

  const weakTopics = Array.from(topicCounts.values())
    .filter((topic) => topic.total >= 3 && accuracy(topic) < 70)
    .map((topic) => ({
      id: `${topic.subjectId}:${topic.topicId ?? normalizeTopicName(topic.name)}`,
      name: topic.name,
      subjectId: topic.subjectId,
      subjectName: topic.subjectName,
      topicId: topic.topicId,
      accuracy: accuracy(topic),
      questionCount: topic.total,
    }))
    .sort(
      (a, b) => a.accuracy - b.accuracy || b.questionCount - a.questionCount,
    )
    .slice(0, 3);

  return {
    completedQuizCount: source.sessions.length,
    questionCount: totalQuestions,
    overallAccuracy:
      totalQuestions === 0
        ? null
        : Math.round((totalCorrect / totalQuestions) * 100),
    activeDays: activity.filter((day) => day.count > 0).length,
    activity,
    subjects,
    weakTopics,
  };
}
