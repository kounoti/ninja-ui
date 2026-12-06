# Ninja UI

**Playful, karakuri-inspired UI components.** A little delight for pages that already inform well.

[日本語の README はこちら](./README.ja.md)

> Status: early. The names (`Ninja UI`, `@ninja-ui/*`) are working titles and may change before the first release.

## Why

Iga, in Mie, Japan, is known as a home of the ninja. People there told us the region has a lot to offer, but its charm does not fully reach visitors. The existing sites convey information properly. What they rarely have is play.

Ninja UI is not a replacement for those sites. It is a hook: swap one to three parts of a page for components that respond to touch like a small mechanism (_karakuri_), and let each one carry a short note about where the idea comes from.

- **Fun to touch.** Utility-first tools make information clear. Ninja UI aims at the feel of pressing, opening, and sliding.
- **Add, don't replace.** Works on top of an existing page. Standard custom elements, no framework required.
- **Chosen by hand.** We prototype many motions and keep the one that people enjoyed after actually touching it.

## Try it

Requires Node 22+ and pnpm 11.

```bash
pnpm install
```

```bash
pnpm dev
```

The playground opens a fictional tourism site with four views:

| View     | What you see                                                 |
| -------- | ------------------------------------------------------------ |
| ビフォー | The original page                                            |
| アフター | The same page with selected parts swapped for Ninja UI       |
| 並べる   | Before and after, side by side                               |
| 触り比べ | Every prototype of one kind (e.g. all buttons), side by side |

You can switch the width (full / PC / tablet / phone). The state lives in the URL, so a link reproduces exactly what you were looking at.

## Repository layout

```
packages/
  core/        Adopted components (stable). Tested and documented.
  labs/        Prototypes. src/<GitHub username>/<kind>-<name>/. Anything goes.
  wordpress/   WordPress block plugin (planned)
apps/
  playground/  Before / after viewer and prototype comparison
  site/        Demo site (planned)
fixtures/
  before-site/ A fictional tourism site used as the "before"
tools/         new-lab, promote, check-deps
docs/          Concept, architecture, workflow, decisions
```

How a component is born:

```
labs (diverge) → compare by touch → promote → polish in core → ship
```

Lists and registries are built from the folder structure, so three people can work in parallel without editing the same file. See [docs/architecture.md](./docs/architecture.md) and [docs/workflow.md](./docs/workflow.md) (Japanese).

## Commands

| Command                        | What it does                                          |
| ------------------------------ | ----------------------------------------------------- |
| `pnpm dev`                     | Start the playground                                  |
| `pnpm dev:lan`                 | Same, reachable from a phone on the same network      |
| `pnpm new:lab <kind> [name]`   | Scaffold a prototype in your own folder               |
| `pnpm promote <user>/<folder>` | Adopt a prototype into `core`                         |
| `pnpm check`                   | Lint, typecheck, test, and dependency-direction check |

## Tech

Web Components (Lit where it helps, plain custom elements where it does not), TypeScript, Vite, pnpm workspaces, Biome, Vitest.

## License

[MIT](./LICENSE). The WordPress plugin, when added, will be GPL-2.0-or-later as WordPress requires.

The "before" site in `fixtures/` is fictional and written for this repository. It does not copy any real site.
