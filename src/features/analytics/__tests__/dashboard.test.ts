import { describe, expect, it } from "vitest";
import { buildDashboard } from "../services/dashboard";
import type { DashboardSourceData } from "../schemas/dashboard";

const subjectId = "00000000-0000-4000-8000-000000000002";
const configId = "00000000-0000-4000-8000-000000000003";
const jobId = "00000000-0000-4000-8000-000000000004";
const topicId = "00000000-0000-4000-8000-000000000005";

function makeSource(): DashboardSourceData {
  return {
    sessions: [
      {
        id: "00000000-0000-4000-8000-000000000011",
        job_id: jobId,
        config_id: configId,
        submitted_at: "2026-12-01T10:00:00.000Z",
      },
      {
        id: "00000000-0000-4000-8000-000000000012",
        job_id: jobId,
        config_id: configId,
        submitted_at: "2026-12-02T10:00:00.000Z",
      },
    ],
    configs: [{ id: configId, subject_id: subjectId, topic_id: topicId }],
    subjects: [{ id: subjectId, name: "Anatomy" }],
    topics: [{ id: topicId, subject_id: subjectId, name: "Neuroanatomy" }],
    questions: [
      {
        id: "00000000-0000-4000-8000-000000000021",
        job_id: jobId,
        correct: ["A"],
        topic: "Neuroanatomy",
      },
      {
        id: "00000000-0000-4000-8000-000000000022",
        job_id: jobId,
        correct: ["B"],
        topic: "Neuroanatomy",
      },
    ],
    answers: [
      {
        session_id: "00000000-0000-4000-8000-000000000011",
        question_id: "00000000-0000-4000-8000-000000000021",
        selected: ["A"],
      },
      {
        session_id: "00000000-0000-4000-8000-000000000011",
        question_id: "00000000-0000-4000-8000-000000000022",
        selected: ["A"],
      },
      {
        session_id: "00000000-0000-4000-8000-000000000012",
        question_id: "00000000-0000-4000-8000-000000000021",
        selected: ["A"],
      },
      {
        session_id: "00000000-0000-4000-8000-000000000012",
        question_id: "00000000-0000-4000-8000-000000000022",
        selected: null,
      },
    ],
  };
}

describe("buildDashboard", () => {
  it("calculates recent accuracy, subject mastery, weak topics, and daily activity", () => {
    const dashboard = buildDashboard(
      makeSource(),
      new Date("2026-12-02T12:00:00.000Z"),
    );

    expect(dashboard.completedQuizCount).toBe(2);
    expect(dashboard.questionCount).toBe(4);
    expect(dashboard.overallAccuracy).toBe(50);
    expect(dashboard.subjects).toEqual([
      {
        id: subjectId,
        name: "Anatomy",
        accuracy: 50,
        questionCount: 4,
      },
    ]);
    expect(dashboard.weakTopics[0]).toMatchObject({
      name: "Neuroanatomy",
      topicId,
      accuracy: 50,
      questionCount: 4,
    });
    expect(dashboard.activeDays).toBe(2);
    expect(dashboard.activity.at(-1)).toMatchObject({
      date: "2026-12-02",
      count: 1,
    });
  });

  it("returns empty analytics without inventing accuracy for a new student", () => {
    const dashboard = buildDashboard(
      {
        sessions: [],
        configs: [],
        subjects: [],
        topics: [],
        questions: [],
        answers: [],
      },
      new Date("2026-12-02T12:00:00.000Z"),
    );

    expect(dashboard.overallAccuracy).toBeNull();
    expect(dashboard.completedQuizCount).toBe(0);
    expect(dashboard.questionCount).toBe(0);
    expect(dashboard.weakTopics).toEqual([]);
    expect(dashboard.activity).toHaveLength(14);
    expect(dashboard.activeDays).toBe(0);
  });
});
