"use client";

import { useId, useState } from "react";
import { ArrowRight, Check, X } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import styles from "./landing.module.css";

type OptionId = "a" | "b" | "c" | "d";

interface DemoItem {
  topic: string;
  question: string;
  options: { id: OptionId; text: string; correct: boolean }[];
  explanationLead: string;
  explanationMark: string;
  explanationTail: string;
  source: string;
}

const ITEMS: DemoItem[] = [
  {
    topic: "Clinical physiology",
    question:
      "Venous return rises during exercise. By which mechanism does stroke volume increase?",
    options: [
      {
        id: "a",
        text: "An increase in heart rate alone, with no change in ventricular filling",
        correct: false,
      },
      {
        id: "b",
        text: "Greater ventricular stretch increases contractile force and stroke volume",
        correct: true,
      },
      {
        id: "c",
        text: "A fall in afterload that empties the ventricle more completely",
        correct: false,
      },
      {
        id: "d",
        text: "An increase in peripheral resistance raising arterial pressure",
        correct: false,
      },
    ],
    explanationLead:
      "More venous return raises end-diastolic volume. Ventricular myocardium stretched by the extra filling contracts more forcefully — the Frank–Starling mechanism — so",
    explanationMark: "stroke volume rises with filling",
    explanationTail: ", independently of heart rate or afterload.",
    source: "Clinical physiology · Lecture 4, slide 12 · synthetic demo item",
  },
  {
    topic: "Renal physiology",
    question:
      "Excess aldosterone action on the collecting duct most directly causes which change?",
    options: [
      {
        id: "a",
        text: "Sodium reabsorption rises; potassium excretion rises with it",
        correct: true,
      },
      {
        id: "b",
        text: "Sodium excretion rises; potassium is retained",
        correct: false,
      },
      {
        id: "c",
        text: "Water reabsorption falls in the proximal tubule",
        correct: false,
      },
      {
        id: "d",
        text: "Glucose reabsorption increases in the proximal tubule",
        correct: false,
      },
    ],
    explanationLead:
      "Aldosterone upregulates epithelial sodium channels in principal cells. Sodium moves from tubular fluid into blood, and the resulting gradient drives",
    explanationMark: "potassium out into the urine",
    explanationTail: " — the sodium retention with potassium wasting of hyperaldosteronism.",
    source: "Renal physiology · Lecture 7, slide 9 · synthetic demo item",
  },
  {
    topic: "Respiratory physiology",
    question:
      "In ARDS, flooded alveoli make lung compliance fall. The direct result is:",
    options: [
      {
        id: "a",
        text: "More pressure needed for each breath — the work of breathing rises",
        correct: true,
      },
      {
        id: "b",
        text: "Larger tidal volumes for the same driving pressure",
        correct: false,
      },
      {
        id: "c",
        text: "Reduced physiological dead space",
        correct: false,
      },
      {
        id: "d",
        text: "Improved ventilation–perfusion matching",
        correct: false,
      },
    ],
    explanationLead:
      "Stiff, fluid-filled alveoli resist expansion, so the same tidal volume demands more pressure. The work of breathing rises, and",
    explanationMark: "underventilated units are perfused but not ventilated",
    explanationTail: " — intrapulmonary shunt that oxygen alone cannot correct.",
    source: "Respiratory physiology · Lecture 3, slide 6 · synthetic demo item",
  },
];

/**
 * Working demonstration deck for the landing page. Content is synthetic
 * demo data, labeled as such in the source legend. "Next card" cycles
 * items with a slide/turn transition; the counter is fixed-place tabular.
 */
export function StudyDeskItem() {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<OptionId | null>(null);
  const [checked, setChecked] = useState(false);
  const groupId = useId();

  const item = ITEMS[index];
  const isCorrect = selected !== null && item.options.find((o) => o.id === selected)?.correct;

  function nextCard() {
    setIndex((i) => (i + 1) % ITEMS.length);
    setSelected(null);
    setChecked(false);
  }

  return (
    <div className={styles.itemSheet}>
      <div key={index} className={styles.cardEnter}>
        <div className={styles.itemHeader}>
          <p className={styles.itemKickerText}>
            Practice item · demo · {item.topic}
          </p>
          <p
            className={styles.itemCount}
            aria-label={`Demo item ${index + 1} of ${ITEMS.length}. In a full session this would be question ${index + 1} of 20.`}
          >
            {String(index + 1).padStart(2, "0")} / 20
          </p>
        </div>

        <fieldset>
          <legend className={styles.questionText}>{item.question}</legend>

          <div className={styles.options}>
            {item.options.map((option) => {
              const isSelected = selected === option.id;
              const showCorrect = checked && option.correct;
              const showWrong = checked && isSelected && !option.correct;
              return (
                <label
                  key={option.id}
                  className={cn(
                    styles.option,
                    isSelected && !checked && styles.optionSelected,
                    showCorrect && styles.optionCorrect,
                    showWrong && styles.optionWrong,
                    checked && !isSelected && !option.correct && styles.optionDimmed,
                  )}
                >
                  <input
                    type="radio"
                    name={`${groupId}-${index}-answer`}
                    value={option.id}
                    checked={isSelected}
                    disabled={checked}
                    onChange={() => setSelected(option.id)}
                    className={styles.optionInput}
                  />
                  <span className={styles.optionLetter} aria-hidden="true">
                    {showCorrect ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : showWrong ? (
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      option.id.toUpperCase()
                    )}
                  </span>
                  <span>{option.text}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className={styles.itemActions}>
          {!checked ? (
            <button
              type="button"
              className={styles.checkButton}
              disabled={selected === null}
              onClick={() => setChecked(true)}
            >
              Check answer
            </button>
          ) : (
            <button type="button" className={styles.resetButton} onClick={nextCard}>
              Next card
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </button>
          )}
          <p className={styles.itemHint}>
            {checked
              ? isCorrect
                ? `Correct — card ${index + 1} of ${ITEMS.length}. Switch to the next card.`
                : `Not quite — the correct answer is marked. Switch to the next card.`
              : "Pick an answer, then check it against the source."}
          </p>
        </div>

        <div aria-live="polite">
          {checked && (
            <div className={styles.explanation}>
              <p className={styles.explanationTitle}>
                {isCorrect ? "Why this fits" : "Why the marked answer fits"}
              </p>
              <p>
                {item.explanationLead}{" "}
                <mark className={styles.highlight}>{item.explanationMark}</mark>
                {item.explanationTail}
              </p>
            </div>
          )}
        </div>

        <p className={styles.sourceLegend}>
          <span>Source</span> {item.source}
        </p>
      </div>
    </div>
  );
}
