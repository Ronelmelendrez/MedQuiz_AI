import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
}));

vi.mock("@/server/supabase/server", () => ({
  createClient: vi.fn(async () => ({ from: mocks.from })),
}));

import { getSidebarSubjects } from "../queries/getSubjectOverview";

describe("getSidebarSubjects", () => {
  beforeEach(() => {
    const data = [
      {
        subject_id: "subject-with-material",
        subject_slug: "anatomy",
        subject_name: "Anatomy",
        is_system: true,
        topic_count: 2,
        material_count: 1,
        ready_count: 1,
        last_activity: "2026-12-24T00:00:00Z",
      },
      {
        subject_id: "subject-without-material",
        subject_slug: "biology",
        subject_name: "Biology",
        is_system: true,
        topic_count: 0,
        material_count: 0,
        ready_count: 0,
        last_activity: null,
      },
    ];
    const query = {
      select: vi.fn(),
      order: vi.fn(),
      then: (resolve: (value: { data: typeof data; error: null }) => unknown) =>
        Promise.resolve({ data, error: null }).then(resolve),
    };
    query.select.mockReturnValue(query);
    query.order.mockReturnValue(query);
    mocks.from.mockReturnValue(query);
  });

  it("uses the lightweight library-count view and excludes empty subjects", async () => {
    await expect(getSidebarSubjects()).resolves.toEqual([
      {
        id: "subject-with-material",
        slug: "anatomy",
        name: "Anatomy",
        isSystem: true,
        topicCount: 2,
        materialCount: 1,
        readyCount: 1,
        lastActivity: "2026-12-24T00:00:00Z",
      },
    ]);

    expect(mocks.from).toHaveBeenCalledWith("subject_library_counts");
  });
});
