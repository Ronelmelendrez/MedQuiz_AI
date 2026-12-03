import { z } from "zod";

export const headerSearchQuerySchema = z
  .string()
  .trim()
  .min(2, "Enter at least 2 characters.")
  .max(100, "Search is limited to 100 characters.");

export type HeaderSearchResult = {
  id: string;
  kind: "material" | "quiz";
  title: string;
  subtitle: string;
  href: string;
};
