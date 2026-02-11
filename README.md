# Zombie Escape Maze Generator

Level generator and BFS solver for [Zombie Escape Online](https://github.com/EnriqueLop/zombie-escape-online). Generates, validates, and scores grid puzzles across 5 difficulty tiers, then optionally pushes them to Firestore.

<p>
  <img src="https://img.shields.io/badge/license-MIT-green" alt="MIT License">
  <img src="https://img.shields.io/badge/node-%3E%3D16-brightgreen" alt="Node >= 16">
</p>

## How It Works

```
level-generator.js    →    solver.js    →    generate_catalog.js    →    push_catalog.py
 (random layout)        (BFS + score)       (parallel workers)          (→ Firestore)
```

1. **Generate** a random grid with walls, zombies, player, and exit
2. **Solve** it with BFS to verify it's winnable
3. **Score** difficulty by analyzing branching factor, threatened turns, and trap dynamics
4. **Classify** into tiers: beginner, easy, medium, hard, expert
5. **Push** to Firestore for the game to consume

## Quick Start

```bash
git clone git@github.com:EnriqueLop/zombie-escape-maze-generator.git
cd zombie-escape-maze-generator

# Generate a full catalog (100 levels per tier, uses all CPU cores)
npm run generate           # outputs catalog.json

# Quick batch (10 levels, single-threaded)
npm run generate:batch     # outputs new_levels.json

# Flexible parallel generation with CLI args
npm run generate:parallel -- --target 50 --min-steps 8

# Verify test levels are solvable
npm run verify

# Simple example (prints 5 candidates to console)
npm run example
```

## Scripts

### `generate_catalog.js` (recommended)

Production-grade generator. Spawns worker threads across all CPU cores and runs 5 generation waves with different zombie/wall configurations to target all difficulty tiers.

```bash
node generate_catalog.js
```

Outputs `catalog.json`:
```json
{
  "beginner": [{ "id": "...", "layout": [...], "score": 2, "difficulty": "beginner", ... }],
  "easy": [...],
  "medium": [...],
  "hard": [...],
  "expert": [...]
}
```

### `generate_parallel.js`

Configurable parallel generator with CLI arguments:

```bash
node generate_parallel.js \
  --target 50 \
  --attempts 5000 \
  --min-steps 6 \
  --min-traps 0 \
  --max-steps 30 \
  --workers 4
```

### `generate_batch.js`

Simple single-threaded generator. Good for quick tests.

```bash
node generate_batch.js     # generates 10 levels → new_levels.json
```

### `push_catalog.py`

Interactive script to push levels from `catalog.json` to Firestore (local emulator or production).

```bash
pip install firebase-admin
python3 push_catalog.py
```

Prompts for: how many levels per tier, local vs production target.

### `verify_current_levels.js`

Verifies all levels in `test-levels.json` are solvable:

```bash
node verify_current_levels.js
```

## Level Format

Levels are arrays of strings representing a grid:

```
P . . # . . . . . .
. # . . . . # # . .
. . . . . . . # . .
. . . . . # # # . Z
. # # P . . . . . .
# . # # # # . # . #
. . # . . . . . . .
# . . . . . # . E .
. . . . . . . . . .
. Z . . . . # . . .
```

| Character | Meaning |
|-----------|---------|
| `P` | Player start |
| `E` | Exit |
| `Z` | Zombie |
| `#` | Wall |
| `.` | Empty space |

**Game rules:** Player moves 1 tile per turn. Zombies move 2 tiles toward the player using greedy Manhattan distance (largest axis first, fallback to other axis). Zombies block each other. Reach the exit to win.

## Difficulty Scoring

The solver replays each solution and computes per-turn metrics:

| Metric | Description |
|--------|-------------|
| `threatenedTurns` | Turns where zombies actively moved |
| `freeTurns` | Turns where all zombies were stuck |
| `criticalTurns` | Turns with exactly 1 solvable direction |
| `puzzleTurns` | Critical turns that also require a direction change |
| `retraps` | Times a zombie goes from free to trapped again |
| `minBranching` | Minimum solvable moves on any threatened turn |
| `avgBranching` | Average solvable moves per threatened turn |
| `marginOfError` | Ratio of turns with alternative paths |

**Composite score** (higher = harder):

```
score = (puzzleTurns × 3) + (retraps × 4) + (threatenedTurns × 1) + ((4 - avgBranching) × 2)
```

**Tier thresholds:**

| Tier | Score Range |
|------|-------------|
| Beginner | < 4 |
| Easy | 4 – 7 |
| Medium | 8 – 13 |
| Hard | 14 – 19 |
| Expert | 20+ |

## Architecture

```
engine.js           Game engine (shared with frontend)
                    - GameEngine class: movement, collision, win/loss
                    - Grid parsing from string layouts

solver.js           BFS solver + difficulty analyzer
                    - solve(layout) → { solved, steps, traps, path }
                    - analyzeDifficulty(layout, path) → metrics + score + tier

level-generator.js  Random layout generator
                    - generateRandomLayout(config) → string[]
                    - Configurable: grid size, wall count, zombie count

worker.js           Worker thread for parallel generation
                    - Receives config from parent, generates & scores levels
                    - Returns results via postMessage

gen.js              Simple example script (5 candidates to console)
generate_batch.js   Quick single-threaded batch (10 levels → file)
generate_parallel.js  Configurable parallel generator (CLI args)
generate_catalog.js   Production catalog builder (5 waves, all tiers)
push_catalog.py     Push catalog to Firestore (local or production)
```

## Contributing

Contributions are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

Ideas for contributions:
- New difficulty metrics or scoring formulas
- Alternative pathfinding algorithms (A*, weighted BFS)
- Grid generation strategies (symmetry, themed layouts)
- Visualization tools for generated levels
- Performance optimizations for the solver

## Related

- [Zombie Escape Online](https://github.com/EnriqueLop/zombie-escape-online) — the game that uses these levels

## License

[MIT](LICENSE)
