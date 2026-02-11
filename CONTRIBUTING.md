# Contributing

Thank you for your interest in improving the maze generator!

## Getting Started

```bash
git clone git@github.com:EnriqueLop/zombie-escape-maze-generator.git
cd zombie-escape-maze-generator

# Verify everything works
npm run verify
npm run example
```

No dependencies to install — the generator uses only Node.js built-in modules.

For pushing levels to Firestore (`push_catalog.py`), you'll need:
```bash
pip install -r requirements.txt
```

## How to Contribute

### Report Bugs

Open an issue describing the problem, steps to reproduce, and your Node.js version.

### Suggest Improvements

Open an issue with your idea. Good areas for contribution:

- **Scoring formula** — propose new difficulty metrics or adjust tier thresholds
- **Generation strategies** — new grid patterns, symmetry constraints, themed layouts
- **Solver improvements** — alternative algorithms, performance optimizations
- **Visualization** — tools to display or debug generated levels

### Submit Code

1. Fork the repo and create a feature branch
2. Make your changes
3. Run `npm run verify` to ensure test levels still pass
4. If you changed the solver or generator, run `npm run generate:batch` to confirm levels generate correctly
5. Open a Pull Request with a clear description

## Code Style

- CommonJS modules (`require`/`module.exports`)
- No external npm dependencies — keep it zero-dependency
- Use descriptive variable names
- Comment non-obvious logic (especially in the solver and scoring formula)

## Adding Test Levels

Add new entries to `test-levels.json`:

```json
{
  "name": "My Level",
  "layout": [
    "#P.....",
    "..#.Z..",
    "....#.E"
  ]
}
```

All levels in this file must be solvable — `npm run verify` will catch any that aren't.
