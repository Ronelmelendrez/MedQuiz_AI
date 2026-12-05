import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  getApprovedMaterialSourcesRepository: vi.fn(),
  createGenerationJobRepository: vi.fn(),
  config: {
    id: "00000000-0000-4000-8000-000000000001",
    subject_id: "00000000-0000-4000-8000-000000000002",
    topic_id: null,
    difficulty: "intermediate",
    cognitive_level: "recall",
    format: "single-best-answer",
    count: 10,
    source_mode: "material-only",
    vignettes: false,
    explanations: true,
    source_sections: [
      {
        materialId: "00000000-0000-4000-8000-000000000003",
        title: "Full document",
        scope: "document",
        sectionId: null,
        sectionIndex: null,
        pageRangeStart: null,
        pageRangeEnd: null,
      },
    ],
  },
}));

vi.mock("@/server/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: {
      getClaims: vi.fn(async () => ({
        data: { claims: { sub: "user-1" } },
      })),
    },
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn(async () => ({ data: mocks.config, error: null })),
          })),
        })),
      })),
    })),
  })),
}));

vi.mock("@/shared/config/env", () => ({
  getPublicEnv: vi.fn(() => ({
    AI_API_KEY: "test-key",
    AI_MODEL: "test-model",
  })),
}));

vi.mock("@/shared/lib/logger", () => ({ log: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("../repositories/materialReadinessRepository", () => ({
  getApprovedMaterialSourcesRepository:
    mocks.getApprovedMaterialSourcesRepository,
}));

vi.mock("../repositories/generationRepository", () => ({
  cancelGenerationJobRepository: vi.fn(),
  createGenerationJobRepository: mocks.createGenerationJobRepository,
  getGenerationJobRepository: vi.fn(),
  insertValidatedQuestionsRepository: vi.fn(),
  updateGenerationJobRepository: vi.fn(),
}));

import { createQuizGenerationJobAction } from "../actions/startGeneration";

describe("createQuizGenerationJobAction approval gate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not enqueue a job when a selected material is not approved", async () => {
    mocks.getApprovedMaterialSourcesRepository.mockResolvedValue({
      ok: false,
      error: {
        code: "VALIDATION",
        message:
          "Selected materials must be fully indexed and approved before quiz generation.",
      },
    });

    const result = await createQuizGenerationJobAction({
      configId: mocks.config.id,
    });

    expect(result).toMatchObject({
      ok: false,
      error: { code: "VALIDATION" },
    });
    expect(mocks.createGenerationJobRepository).not.toHaveBeenCalled();
  });

  it("enqueues a job when every selected material is approved", async () => {
    mocks.getApprovedMaterialSourcesRepository.mockResolvedValue({
      ok: true,
      value: new Map([
        [
          mocks.config.source_sections[0].materialId,
          {
            id: mocks.config.source_sections[0].materialId,
            topicId: "00000000-0000-4000-8000-000000000004",
            pageCount: 12,
            activeChunkSetId: "set-1",
          },
        ],
      ]),
    });
    mocks.createGenerationJobRepository.mockResolvedValue({
      id: "00000000-0000-4000-8000-000000000005",
    });

    const result = await createQuizGenerationJobAction({
      configId: mocks.config.id,
    });

    expect(result).toEqual({
      ok: true,
      value: { jobId: "00000000-0000-4000-8000-000000000005" },
    });
    expect(mocks.createGenerationJobRepository).toHaveBeenCalledWith(
      "user-1",
      mocks.config.id,
      "test-model",
    );
  });
});
