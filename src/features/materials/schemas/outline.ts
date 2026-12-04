import { z } from "zod";

export const outlineItemSchema = z
  .object({
    id: z.string().uuid().optional(),
    title: z.string().trim().min(2).max(120),
    startPage: z.number().int().positive().nullable(),
    endPage: z.number().int().positive().nullable(),
    selected: z.boolean(),
  })
  .refine(
    (item) =>
      item.startPage === null ||
      item.endPage === null ||
      item.startPage <= item.endPage,
    {
      message: "Start page must be before or equal to end page.",
      path: ["endPage"],
    },
  );

export const outlineSchema = z.object({
  items: z.array(outlineItemSchema).min(1).max(100),
});

export type OutlineItem = z.infer<typeof outlineItemSchema>;
export type MaterialOutline = {
  id: string;
  materialId: string;
  items: OutlineItem[];
  status: "draft" | "generated" | "confirmed";
};
