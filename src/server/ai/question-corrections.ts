import type { GeneratedQuestion } from "@/features/quiz-generation";

type CorrectionSourceChunk = {
  id: string;
  content: string;
};

const elasticRecoilExplanationV1 =
  "The internal elastic lamina is part of the tunica intima and is composed of elastin, with holes that allow substances to diffuse from the blood into deeper layers of the vessel wall. However, elastic recoil that helps maintain steady blood flow in elastic arteries is primarily associated with the elastic lamellae in the tunica media.";

function findElasticRecoilSupport(sourceChunks: CorrectionSourceChunk[]) {
  const intima = sourceChunks.find(({ content }) => {
    const text = content.toLowerCase();
    return (
      text.includes("tunica intima") &&
      /internal (elastic|plastic) lamina/.test(text) &&
      text.includes("elastin") &&
      text.includes("holes") &&
      text.includes("diffusion")
    );
  });
  const media = sourceChunks.find(({ content }) => {
    const text = content.toLowerCase();
    return text.includes("tunica media") && /elastic lamellae?/.test(text);
  });
  const recoil = sourceChunks.find(({ content }) => {
    const text = content.toLowerCase();
    return (
      text.includes("elastic recoil") &&
      /(steady pressure|steady flow)/.test(text)
    );
  });

  if (!intima || !media || !recoil) return null;
  return [intima.id, media.id, recoil.id];
}

function isElasticArterialRecoilQuestion(question: GeneratedQuestion) {
  const stem = question.stem.toLowerCase();
  const correctChoice = question.choices
    .find((choice) => question.correct.includes(choice.id))
    ?.text.toLowerCase();

  return (
    stem.includes("elastic recoil") &&
    /(large arteries|elastic arteries|aorta)/.test(stem) &&
    question.correct.length === 1 &&
    question.correct[0] === "B" &&
    Boolean(
      correctChoice?.includes("elastic lamellae") &&
      correctChoice.includes("tunica media"),
    )
  );
}

export function applyVersionedQuestionContentCorrections(
  questions: GeneratedQuestion[],
  sourceChunks: CorrectionSourceChunk[],
) {
  const supportingSourceIds = findElasticRecoilSupport(sourceChunks);
  if (!supportingSourceIds) return questions;

  return questions.map((question) => {
    if (!isElasticArterialRecoilQuestion(question)) return question;

    return {
      ...question,
      explanation: elasticRecoilExplanationV1,
      sourceChunkIds: Array.from(
        new Set([...question.sourceChunkIds, ...supportingSourceIds]),
      ),
    };
  });
}
