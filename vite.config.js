import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import Components from "unplugin-vue-components/vite";
import Icons from "unplugin-icons/vite";
import IconsResolver from "unplugin-icons/resolver";
import AutoImport from "unplugin-auto-import/vite";

import { BootstrapVueNextResolver } from "bootstrap-vue-next/resolvers";

const config = defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },

  build: {
    minify: true,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "pkmn-dex",
              test: /node_modules[\\/]@pkmn[\\/]dex[\\/]build[\\/]index/,
            },
            {
              name: "pkmn-mods",
              test: /node_modules[\\/]@pkmn[\\/]mods[\\/]/,
            },
            {
              name: "bootstrap-vue-next",
              test: /node_modules[\\/]bootstrap-vue-next[\\/]/,
            },
          ],
        },
      },
    },
  },

  plugins: [
    vue(),
    Components({
      resolvers: [
        BootstrapVueNextResolver(),
        IconsResolver(),
      ],
      dts: "src/components.d.ts",
    }),
    Icons({
      compiler: 'vue3',
      autoInstall: true
    }),
    AutoImport({
      imports: ["vue", "vue-router", "@vueuse/core"],
      dts: "src/auto-imports.d.ts",
      eslintrc: {
        enabled: true,
      }
    }),
  ],

  server: {
    port: 3333,
  },

  test: {
    testTimeout: 60000,
  },

  base: "./",
});

export default config;
