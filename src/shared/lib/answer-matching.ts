export function areChoiceSetsEqual(
  selected: string[] | null,
  correct: string[],
) {
  return (
    selected !== null &&
    selected.length === correct.length &&
    new Set(selected).size === selected.length &&
    selected.every((choiceId) => correct.includes(choiceId))
  );
}
