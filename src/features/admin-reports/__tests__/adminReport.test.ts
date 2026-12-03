import { describe, expect, it } from "vitest";
import { updateReportStatusSchema } from "../schemas/adminReport";

describe("admin report status schema", () => {
  it("accepts a valid report status update", () => {
    const result = updateReportStatusSchema.safeParse({
      reportId: "6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e",
      status: "resolved",
    });

    expect(result.success).toBe(true);
  });

  it("rejects unknown statuses and malformed report IDs", () => {
    expect(
      updateReportStatusSchema.safeParse({
        reportId: "not-a-uuid",
        status: "resolved",
      }).success,
    ).toBe(false);
    expect(
      updateReportStatusSchema.safeParse({
        reportId: "6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e",
        status: "approved",
      }).success,
    ).toBe(false);
  });
});
