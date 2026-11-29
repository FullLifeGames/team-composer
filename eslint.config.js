import comments from "@eslint-community/eslint-plugin-eslint-comments";
import prettierConfig from "@vue/eslint-config-prettier";
import {
  defineConfigWithVueTs,
  vueTsConfigs,
} from "@vue/eslint-config-typescript";
import pluginVue from "eslint-plugin-vue";
import globals from "globals";

import autoImport from "./.eslintrc-auto-import.json" with { type: "json" };

export default defineConfigWithVueTs(
  {
    ignores: [
      "**/dist/**",
      "**/public/**",
      "**/build/**",
      "**/coverage/**",
      "**/*.js",
      "src/auto-imports.d.ts",
      "src/components.d.ts",
    ],
  },
  pluginVue.configs["flat/recommended"],
  vueTsConfigs.recommended,
  prettierConfig,
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
        ...autoImport.globals,
      },
    },
    plugins: {
      "@eslint-community/eslint-comments": comments,
    },
    rules: {
      "no-unused-vars": "off",
      "@typescript-eslint/no-unused-vars": "off",
      "@typescript-eslint/explicit-module-boundary-types": "off",
      "@eslint-community/eslint-comments/disable-enable-pair": [
        "error",
        { allowWholeFile: true },
      ],
      "no-console": process.env.NODE_ENV === "production" ? "warn" : "off",
      "no-debugger": process.env.NODE_ENV === "production" ? "warn" : "off",
    },
  },
);
