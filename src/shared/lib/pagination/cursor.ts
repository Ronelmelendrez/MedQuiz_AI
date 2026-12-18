import { z } from "zod";

export type QuizHistoryCursor = {
  startedAt: string;
  id: string;
};

const quizHistoryCursorSchema = z.object({
  startedAt: z.string().datetime({ offset: true }),
  id: z.string().uuid(),
});

export function encodeCursor(payload: object): string {
  return Buffer.from(JSON.stringify(payload), "utf8")
    .toString("base64")
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

export function decodeCursor(cursor: string): QuizHistoryCursor | null {
  try {
    const base64 = cursor.replaceAll("-", "+").replaceAll("_", "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const parsed: unknown = JSON.parse(
      Buffer.from(padded, "base64").toString("utf8"),
    );
    const decoded = quizHistoryCursorSchema.safeParse(parsed);
    return decoded.success ? decoded.data : null;
  } catch {
    return null;
  }
}

export function decodeOpaqueCursor(cursor: string): unknown | null {
  try {
    const base64 = cursor.replaceAll("-", "+").replaceAll("_", "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    return JSON.parse(Buffer.from(padded, "base64").toString("utf8"));
  } catch {
    return null;
  }
}
