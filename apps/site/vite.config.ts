import { defineConfig } from "vite";

export default defineConfig({
  // どの場所に置いても動くよう、読み込む物を相対の場所で指す。
  base: "./",
  server: { port: 5174 },
});
