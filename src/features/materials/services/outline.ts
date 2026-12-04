import { randomUUID } from "node:crypto";
import { outlineSchema, type OutlineItem } from "../schemas/outline";

export function parseOutline(value: unknown) {
  return outlineSchema.safeParse(value);
}

export function outlineFromHeadingText(text: string, pageCount: number | null) {
  const headingPattern =
    /^\s*(?:chapter|section|unit|module|\d+(?:[.)]|\b))[^\n]{3,100}$/gim;
  const matches = Array.from(text.matchAll(headingPattern));

  const items: OutlineItem[] = matches
    .slice(0, 100)
    .map((match) => ({
      id: randomUUID(),
      title: match[0]
        .trim()
        .replace(/^[\s#*.-]+/, "")
        .slice(0, 120),
      startPage: null,
      endPage: null,
      selected: true,
    }))
    .filter(
      (item, index, all) =>
        all.findIndex(
          (candidate) =>
            candidate.title.toLowerCase() === item.title.toLowerCase(),
        ) === index,
    );

  if (items.length > 0) return items;

  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);

  if (words.length === 0) return [];

  const chunkSize = Math.max(120, Math.ceil(words.length / 6));
  for (
    let index = 0;
    index < words.length && items.length < 6;
    index += chunkSize
  ) {
    const title = words.slice(index, index + 18).join(" ");
    if (title.length >= 3) {
      items.push({
        id: randomUUID(),
        title: `${index === 0 ? "Introduction" : `Section ${items.length + 1}`}: ${title}`,
        startPage: pageCount ? Math.min(pageCount, items.length + 1) : null,
        endPage: pageCount ? Math.min(pageCount, items.length + 1) : null,
        selected: true,
      });
    }
  }

  return items;
}
