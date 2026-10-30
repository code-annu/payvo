import eslint from "@eslint/js";
import tseslint from "typescript-eslint";
import { defineConfig } from "eslint/config";


export default defineConfig(
  // 1. Ignore build output and dependencies
  {
    ignores: ["dist/**", "node_modules/**"],
  },
  // 2. Apply recommended JS and TS rules
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  // 3. Optional: Custom rules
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
