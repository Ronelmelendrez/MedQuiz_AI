import { describe, expect, it } from "vitest";
import type { GeneratedQuestion } from "@/features/quiz-generation";
import { applyVersionedQuestionContentCorrections } from "../question-corrections";

const intimaSourceId = "40cb6412-e9ec-47df-8a3d-2b64ea3148b7";
const mediaSourceId = "2eb8b8c5-f1c8-447b-8340-edfd7c234622";
const recoilSourceId = "9a7ce539-28dc-4624-b5ac-2cb64a7d601d";
const approvedExplanation =
  "The internal elastic lamina is part of the tunica intima and is composed of elastin, with holes that allow substances to diffuse from the blood into deeper layers of the vessel wall. However, elastic recoil that helps maintain steady blood flow in elastic arteries is primarily associated with the elastic lamellae in the tunica media.";

function createQuestion(): GeneratedQuestion {
  return {
    type: "clinical-vignette",
    answerMode: "single",
    stem: "A patient presents with reduced elastic recoil of large arteries, leading to diminished steady blood flow. Which vessel type’s structural feature is most directly responsible for this recoil?",
    choices: [
      { id: "A", text: "Tunica intima of muscular arteries" },
      {
        id: "B",
        text: "Elastic lamellae in the tunica media of elastic arteries",
      },
      { id: "C", text: "Smooth muscle layers of small arteries" },
      { id: "D", text: "Adventitial collagen of veins" },
    ],
    correct: ["B"],
    explanation:
      "Elastic arteries rely on elastic lamellae in their thick tunica media to provide recoil and maintain steady flow.",
    distractorNotes: {},
    sourceChunkIds: [mediaSourceId, recoilSourceId],
    referenceAssisted: false,
  };
}

const sourceChunks = [
  {
    id: intimaSourceId,
    content:
      "TUNICA INTIMA consists of endothelium. Internal plastic lamina is composed of elastin, with holes allowing diffusion into deeper layers.",
  },
  {
    id: mediaSourceId,
    content:
      "Elastic arteries have a thick tunica media with elastic lamellae.",
  },
  {
    id: recoilSourceId,
    content: "Elastic recoil helps move blood flow under steady pressure.",
  },
];

describe("versioned question content corrections", () => {
  it("uses the approved explanation for new, source-supported elastic recoil questions", () => {
    const [corrected] = applyVersionedQuestionContentCorrections(
      [createQuestion()],
      sourceChunks,
    );

    expect(corrected.explanation).toBe(approvedExplanation);
    expect(corrected.correct).toEqual(["B"]);
    expect(corrected.choices).toEqual(createQuestion().choices);
    expect(corrected.stem).toBe(createQuestion().stem);
    expect(corrected.sourceChunkIds).toEqual([
      mediaSourceId,
      recoilSourceId,
      intimaSourceId,
    ]);
  });

  it("leaves unrelated questions and unsupported source context unchanged", () => {
    const question = createQuestion();
    const unrelated = {
      ...question,
      stem: "Which layer contains the vessel's smooth muscle?",
    };
    const [unchangedQuestion] = applyVersionedQuestionContentCorrections(
      [unrelated],
      sourceChunks,
    );
    expect(unchangedQuestion).toEqual(unrelated);

    const [unsupportedQuestion] = applyVersionedQuestionContentCorrections(
      [question],
      sourceChunks.slice(1),
    );
    expect(unsupportedQuestion).toEqual(question);
  });
});
