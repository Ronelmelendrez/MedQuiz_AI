import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("../actions/reviewMaterialPage", () => ({
  reviewMaterialPageAction: vi.fn(),
}));

import { MaterialReader } from "../components/MaterialReader";

describe("pasted material rendering", () => {
  it("renders pasted content as escaped plain text", () => {
    const markup = renderToStaticMarkup(
      <MaterialReader
        materialId="6aaaf7b5-bd0c-4a21-bb6a-fb9afcceec0e"
        sourceType="text"
        materialReviewStatus="pending"
        pages={[
          {
            id: "c78e0d4b-1605-4db4-bf98-b2708e3f3c24",
            sourceIndex: 1,
            pageNumber: null,
            extractionStatus: "completed",
            extractionMethod: "docx_text",
            originalText: "<script>alert(1)</script>",
            correctedText: null,
            confidence: null,
            visualAnalysisStatus: "not_required",
            visualAnalysisText: null,
            visualAnalysisProvider: null,
            visualAnalysisModel: null,
            visualAnalysisVersion: null,
            visualAnalysisError: null,
            reviewStatus: "pending",
          },
        ]}
      />,
    );

    expect(markup).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(markup).not.toContain("<script>");
  });
});
