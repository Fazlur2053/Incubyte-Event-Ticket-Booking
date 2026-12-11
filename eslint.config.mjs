import eslint from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

export default [
  { ignores: ["**/dist/**", "**/coverage/**", ".qodo/**", "prompts/**"] },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["backend/**/*.{ts,cjs}", "frontend/vite.config.ts"],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["backend/tests/**/*.ts"],
    languageOptions: { globals: globals.jest },
  },
  {
    files: ["frontend/src/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser },
  },
];
