export type DemoOption = {
  id: string;
  text: string;
};

export type DemoItemData = {
  id: string;
  /** Position label shown at the top-right of the card, e.g. "01 / 20". */
  position: string;
  stem: string;
  options: readonly DemoOption[];
  correctId: string;
  explanation: {
    before: string;
    highlight: string;
    after: string;
  };
  source: string;
};

/**
 * Synthetic demonstration items, cycled through by the hero carousel
 * ("Try another item" / dots). All content is illustrative and must
 * stay labeled as synthetic.
 */
export const DEMO_ITEMS: readonly DemoItemData[] = [
  {
    id: "stroke-volume",
    position: "01 / 20",
    stem: "Venous return rises during exercise. By which mechanism does stroke volume increase?",
    options: [
      {
        id: "A",
        text: "An increase in heart rate alone, with no change in ventricular filling",
      },
      {
        id: "B",
        text: "Greater ventricular stretch increases contractile force and stroke volume",
      },
      {
        id: "C",
        text: "A fall in afterload that empties the ventricle more completely",
      },
      {
        id: "D",
        text: "An increase in peripheral resistance raising arterial pressure",
      },
    ],
    correctId: "B",
    explanation: {
      before:
        "More venous return raises end-diastolic volume. Ventricular myocardium stretched by the extra filling contracts more forcefully — the Frank-Starling mechanism — so",
      highlight: "stroke volume rises with filling",
      after: ", independently of heart rate or afterload.",
    },
    source: "Clinical physiology · Lecture 4, slide 12 · synthetic demo item",
  },
  {
    id: "adh-osmolality",
    position: "02 / 20",
    stem: "Plasma osmolality rises after heavy sweating. How does the kidney respond?",
    options: [
      {
        id: "A",
        text: "Aldosterone-driven sodium retention raises plasma osmolality further",
      },
      {
        id: "B",
        text: "Glomerular filtration falls until plasma osmolality normalizes",
      },
      {
        id: "C",
        text: "ADH inserts aquaporins into collecting-duct cells, increasing water reabsorption",
      },
      {
        id: "D",
        text: "The medullary osmotic gradient is washed out, excreting dilute urine",
      },
    ],
    correctId: "C",
    explanation: {
      before:
        "Osmoreceptors trigger ADH release from the posterior pituitary. In the collecting duct, ADH moves aquaporin-2 channels to the apical membrane, so",
      highlight: "water follows the medullary gradient back into blood",
      after: ", producing less, more concentrated urine.",
    },
    source: "Renal physiology · Lecture 7, slide 9 · synthetic demo item",
  },
  {
    id: "hypoventilation",
    position: "03 / 20",
    stem: "A patient hypoventilates during sedation. Which blood gas change is expected first?",
    options: [
      {
        id: "A",
        text: "PaCO₂ rises, lowering pH — acute respiratory acidosis",
      },
      {
        id: "B",
        text: "PaCO₂ falls, raising pH — acute respiratory alkalosis",
      },
      {
        id: "C",
        text: "Bicarbonate rises immediately, compensating before any pH change",
      },
      {
        id: "D",
        text: "PaO₂ rises as carbon dioxide is retained",
      },
    ],
    correctId: "A",
    explanation: {
      before:
        "Reduced alveolar ventilation retains carbon dioxide. CO₂ combines with water to form carbonic acid, so",
      highlight: "PaCO₂ rises and pH falls",
      after: ", before the kidneys have time to compensate with bicarbonate.",
    },
    source:
      "Respiratory physiology · Lecture 3, slide 14 · synthetic demo item",
  },
  {
    id: "furosemide-site",
    position: "04 / 20",
    stem: "Furosemide produces a rapid, large diuresis. Where does it act?",
    options: [
      {
        id: "A",
        text: "Sodium–hydrogen exchange in the proximal tubule",
      },
      {
        id: "B",
        text: "Epithelial sodium channels in the collecting duct",
      },
      {
        id: "C",
        text: "Aldosterone receptors in principal cells",
      },
      {
        id: "D",
        text: "The Na⁺–K⁺–2Cl⁻ cotransporter in the thick ascending limb",
      },
    ],
    correctId: "D",
    explanation: {
      before:
        "Loop diuretics block the NKCC2 cotransporter where a large share of filtered salt is normally reabsorbed, so",
      highlight: "sodium, potassium and chloride stay in the tubule",
      after:
        ", and water follows them out — also washing out the medullary gradient.",
    },
    source: "Pharmacology · Lecture 6, slide 5 · synthetic demo item",
  },
  {
    id: "type-1-diabetes",
    position: "05 / 20",
    stem: "A child presents with hyperglycemia, ketones, and autoantibodies against pancreatic beta cells. What is the underlying mechanism?",
    options: [
      {
        id: "A",
        text: "Insulin receptors that no longer respond to insulin",
      },
      {
        id: "B",
        text: "Autoimmune destruction of insulin-secreting beta cells",
      },
      {
        id: "C",
        text: "A glucagon-secreting tumor driving glucose production",
      },
      {
        id: "D",
        text: "Insulin resistance from obesity alone, with intact beta cells",
      },
    ],
    correctId: "B",
    explanation: {
      before:
        "Autoimmune loss of beta-cell mass removes the insulin signal entirely. The resulting",
      highlight: "absolute insulin deficiency",
      after:
        "lets glucose and ketones rise, because cells cannot take up glucose and fat breakdown goes unchecked.",
    },
    source: "Endocrinology · Lecture 2, slide 11 · synthetic demo item",
  },
];
