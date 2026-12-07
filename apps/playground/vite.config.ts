import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";

const LABS_SRC = fileURLToPath(new URL("../../packages/labs/src", import.meta.url));
const REGISTRY = fileURLToPath(new URL("../../packages/labs/registry/index.ts", import.meta.url));

/**
 * 試作のフォルダが増えた・減った時に、一覧を組み直して画面を読み込み直す。
 * 試作は確認環境の外(packages/labs)にあるので、Vite の既定の見張りだけでは
 * 新しいフォルダに気づかず、`pnpm dev` を入れ直すまで一覧に出なかった。
 */
function reloadOnLabChange(): Plugin {
  return {
    name: "ninja:reload-on-lab-change",
    configureServer(server) {
      server.watcher.add(LABS_SRC);
      const onChange = (file: string): void => {
        if (!file.startsWith(LABS_SRC) || !/(index\.ts|meta\.json)$/.test(file)) return;
        for (const mod of server.moduleGraph.getModulesByFile(REGISTRY) ?? []) {
          server.moduleGraph.invalidateModule(mod);
        }
        server.ws.send({ type: "full-reload" });
      };
      server.watcher.on("add", onChange);
      server.watcher.on("unlink", onChange);
    },
  };
}

export default defineConfig({
  // どの場所に置いても動くよう、読み込む物を相対の場所で指す。
  // GitHub Pages は https://<持ち主>.github.io/ninja-ui/ の下で配る。
  base: "./",
  // fixtures/before-site/ を /before-site/ としてそのまま配る。
  // ビフォーのページには手を入れない、という約束を配り方でも守る。
  publicDir: fileURLToPath(new URL("../../fixtures", import.meta.url)),
  plugins: [reloadOnLabChange()],
  build: {
    rollupOptions: {
      input: {
        index: fileURLToPath(new URL("./index.html", import.meta.url)),
        frame: fileURLToPath(new URL("./frame.html", import.meta.url)),
      },
    },
  },
});
