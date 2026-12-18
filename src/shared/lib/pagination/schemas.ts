import { z } from "zod";

export const pageSizeSchema = z.coerce.number().int().min(1).max(100).default(20);
export const pageNumberSchema = z.coerce.number().int().min(1).max(10000).default(1);

