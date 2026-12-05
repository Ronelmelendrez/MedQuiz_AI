import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));

vi.mock("@/server/supabase/server", () => ({
  createClient: vi.fn(async () => ({ rpc: mocks.rpc })),
}));

import { insertValidatedQuestionsRepository } from "../repositories/generationRepository";

const jobId = "00000000-0000-4000-8000-000000000001";
const materialId = "00000000-0000-4000-8000-000000000002";
const chunkId = "00000000-0000-4000-8000-000000000003";
const chunkSetId = "00000000-0000-4000-8000-000000000004";

const question = {
  type: "multiple-answer" as const,
  answerMode: "multiple" as const,
  stem: "Which layer contains the vessel's elastic lamellae?",
  choices: [
    { id: "A" as const, text: "Tunica intima" },
    { id: "B" as const, text: "Tunica media" },
    { id: "C" as const, text: "Tunica adventitia" },
    { id: "D" as const, text: "Endothelium" },
  ],
  correct: ["B" as const, "C" as const],
  explanation:
    "The tunica media contains elastic lamellae that support recoil.",
  distractorNotes: {},
  sourceChunkIds: [chunkId],
  referenceAssisted: false,
};

describe("atomic generation question insertion repository", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sends the source snapshot and maps inserted question records", async () => {
    mocks.rpc.mockResolvedValue({
      error: null,
      data: {
        ok: true,
        questions: [
          {
            id: "00000000-0000-4000-8000-000000000005",
            job_id: jobId,
            type: "multiple-answer",
            answer_mode: "multiple",
            stem: question.stem,
            choices: question.choices,
            correct: ["B", "C"],
            explanation: question.explanation,
            distractor_notes: {},
            subject: null,
            topic: null,
            source_chunk_ids: [chunkId],
            source_document: "lecture.pdf",
            source_page: 2,
            source_mode: "material-only",
            validation_status: "auto-validated",
          },
        ],
      },
    });

    const result = await insertValidatedQuestionsRepository(
      jobId,
      [question],
      new Map([[materialId, chunkSetId]]),
    );

    expect(mocks.rpc).toHaveBeenCalledWith(
      "insert_generation_questions_if_sources_approved",
      {
        p_job_id: jobId,
        p_expected_chunk_sets: [
          { material_id: materialId, chunk_set_id: chunkSetId },
        ],
        p_questions: [
          {
            type: question.type,
            answer_mode: question.answerMode,
            stem: question.stem,
            choices: question.choices,
            correct: question.correct,
            explanation: question.explanation,
            distractor_notes: question.distractorNotes,
            subject: null,
            topic: null,
            source_chunk_ids: [chunkId],
          },
        ],
      },
    );
    expect(result).toMatchObject({
      ok: true,
      value: [
        {
          jobId,
          answerMode: "multiple",
          correct: ["B", "C"],
          sourceDocument: "lecture.pdf",
          sourcePage: 2,
          validationStatus: "auto-validated",
        },
      ],
    });
  });

  it("returns structured stale-source failures without reporting success", async () => {
    mocks.rpc.mockResolvedValue({
      error: null,
      data: {
        ok: false,
        code: "VALIDATION",
        message:
          "A selected material changed during generation. Please try again.",
      },
    });

    const result = await insertValidatedQuestionsRepository(
      jobId,
      [question],
      new Map([[materialId, chunkSetId]]),
    );

    expect(result).toEqual({
      ok: false,
      error: {
        code: "VALIDATION",
        message:
          "A selected material changed during generation. Please try again.",
      },
    });
  });
});
