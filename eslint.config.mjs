import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  {
    ignores: [
      ".next/**",
      "out/**",
      "build/**",
      ".github/modernize/**",
      ".opencode/**",
      ".impeccable/**",
    ],
  },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/features/*/components/**",
                "@/features/*/actions/**",
                "@/features/*/queries/**",
                "@/features/*/services/**",
                "@/features/*/repositories/**",
                "@/features/*/schemas/**",
                "@/features/*/hooks/**",
                "@/features/*/__tests__/**",
              ],
              message:
                "Import features through their public index.ts or a documented server entry.",
            },
          ],
        },
      ],
    },
  },
];

export default eslintConfig;
