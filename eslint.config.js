import eslint from "@eslint/js";
import tseslint from "typescript-eslint";
import { defineConfig } from "eslint/config";

export default defineConfig(
  // 1. Ignore build output and dependencies
  {
    ignores: [
      "**/dist/**",
      "**/node_modules/**",
      "**/test/**",
      "**/tests/**",
      "**/generated/**",
      "scripts/**",
    ],
  },
  // 2. Apply recommended JS and TS rules
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  // 3. Keep persistence and infrastructure packages on the server
  {
    files: [
      "apps/**/web/**/*.{js,jsx,ts,tsx}",
      "apps/**/frontend/**/*.{js,jsx,ts,tsx}",
      "apps/**/client/**/*.{js,jsx,ts,tsx}",
      "apps/**/*.{jsx,tsx}",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@payvo/database",
              message: "Frontend code must access data through a backend API.",
            },
            {
              name: "@payvo/redis",
              message: "Frontend code must access Redis through a backend API.",
            },
            {
              name: "redis",
              message: "Frontend code must access Redis through a backend API.",
            },
            {
              name: "ioredis",
              message: "Frontend code must access Redis through a backend API.",
            },
          ],
          patterns: [
            {
              group: ["@payvo/database/*", "@payvo/redis/*"],
              message:
                "Frontend code must access infrastructure through a backend API.",
            },
          ],
        },
      ],
    },
  },
  // 4. Optional: Custom rules
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/no-explicit-any": "warn",
    },
  },
);
