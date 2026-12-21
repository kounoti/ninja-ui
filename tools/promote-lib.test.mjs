import { describe, expect, it } from "vitest";
import { otherRelativeImports, sharedImports, useSharedBeside } from "./promote-lib.mjs";

describe("sharedImports", () => {
  it("自分のフォルダの直下に置いた、共有のファイルを拾う", () => {
    const source = `import { KEMURI_CSS, kemuri } from "../kemuri-base";\nimport x from "./part";`;
    expect(sharedImports(source)).toEqual(["kemuri-base"]);
  });

  it("拡張子が付いていても、同じ名前として拾う。重なりは 1 つにする", () => {
    const source = `import a from '../kemuri-base.ts';\nexport { b } from "../kemuri-base";`;
    expect(sharedImports(source)).toEqual(["kemuri-base"]);
  });

  it("他の案のフォルダの中や、もっと上は、共有のファイルとして拾わない", () => {
    const source = `import a from "../toast-kemuri/index";\nimport b from "../../kimatata/x";`;
    expect(sharedImports(source)).toEqual([]);
  });

  it("パッケージの名前と、同じフォルダの中は、拾わない", () => {
    const source = `import a from "@ninja-ui/core/shared/a11y";\nimport b from "./part";`;
    expect(sharedImports(source)).toEqual([]);
  });
});

describe("otherRelativeImports", () => {
  it("案のフォルダの外を指す物のうち、共有のファイルではない物を返す", () => {
    const source = [
      `import a from "../kemuri-base";`,
      `import b from "../toast-kemuri/index";`,
      `import c from "../../kimatata/x";`,
      `import d from "./part";`,
    ].join("\n");
    expect(otherRelativeImports(source)).toEqual(["../toast-kemuri/index", "../../kimatata/x"]);
  });
});

describe("useSharedBeside", () => {
  it("共有のファイルを、隣に置いた物として読むように直す", () => {
    const source = `import { kemuri } from "../kemuri-base";\nimport b from "../toast-kemuri/index";`;
    expect(useSharedBeside(source)).toBe(
      `import { kemuri } from "./kemuri-base";\nimport b from "../toast-kemuri/index";`,
    );
  });
});
