import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  // fixtures/before-site/ を /before-site/ としてそのまま配る。
  // ビフォーのページには手を入れない、という約束を配り方でも守る。
  publicDir: fileURLToPath(new URL("../../fixtures", import.meta.url)),
  build: {
    rollupOptions: {
      input: {
        index: fileURLToPath(new URL("./index.html", import.meta.url)),
        frame: fileURLToPath(new URL("./frame.html", import.meta.url)),
      },
    },
  },
});
