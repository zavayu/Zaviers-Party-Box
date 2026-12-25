# React + Vite

Word Hunt loads its rules from the repository's `shared/` directory. Install
dependencies and run build or start commands from `client/` and `server/` as
usual, with `shared/` available alongside both directories.

## Imposter catalog

Edit `src/game-data/imposterCatalog.js` to change words and hints for both
Pass & Play and Online. Every word belongs to one hint group in its category.
Use a single word for each hint so the Imposter can say it as their clue.
Aim for at least five recognizable answers that genuinely fit it, and avoid
using any word from an answer as its hint. Set `broad: true` for decks with
50–60 words; narrower decks use 30–40.
Set `specialty: true` for categories
players should choose explicitly rather than draw through Surprise Me. Turning
hints off hides the clue without changing the word pool.

Draws avoid words seen in the past hour when possible. Pass & Play remembers
them in the current browser, including across reloads; Online remembers them
in the active room. When every eligible word is recent, the oldest draw is
reused first.

From the repository root, run `node scripts/sync-imposter-catalog.mjs --write`
to validate the catalog and regenerate the checked-in server copy. Both
packages can then build independently. Run
`node scripts/sync-imposter-catalog.mjs --check` to validate without writing.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) (or [oxc](https://oxc.rs) when used in [rolldown-vite](https://vite.dev/guide/rolldown)) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
