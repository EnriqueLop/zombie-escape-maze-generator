const { GameEngine } = require('./engine.js');

const DIRECTIONS = [
    { dx: 0, dy: -1 }, { dx: 0, dy: 1 },
    { dx: -1, dy: 0 }, { dx: 1, dy: 0 }
];

/**
 * Core BFS from an engine's current state.
 */
function _bfs(engine, maxIter) {
    if (engine.state.zombies.length === 0) return { solved: true, steps: 0, traps: 0, path: [], trivial: true };

    let queue = [{
        state: engine.cloneState(),
        path: [],
        traps: 0
    }];

    let visited = new Set();
    let iterations = 0;

    while (queue.length > 0) {
        iterations++;
        if (iterations > maxIter) return { solved: false };

        let current = queue.shift();
        let cState = current.state;

        let hash = `${cState.player.x},${cState.player.y}|` +
            cState.zombies.map(z => `${z.x},${z.y}`).sort().join('|');

        if (visited.has(hash)) continue;
        visited.add(hash);

        if (cState.player.x === cState.exit.x && cState.player.y === cState.exit.y) {
            return { solved: true, steps: current.path.length, traps: current.traps, path: current.path };
        }

        engine.state = cState;

        for (let m of DIRECTIONS) {
            engine.state = JSON.parse(JSON.stringify(cState));
            let res = engine.movePlayer(m.dx, m.dy);

            if (res.status !== 'lost') {
                let newTraps = current.traps + (res.trapEvents || 0);
                if (res.status === 'won') {
                    return { solved: true, steps: current.path.length + 1, traps: newTraps, path: [...current.path, m] };
                }
                queue.push({
                    state: engine.cloneState(),
                    path: [...current.path, m],
                    traps: newTraps
                });
            }
        }
    }
    return { solved: false };
}

/**
 * Quick solvability check from an engine state. No path/traps tracking needed
 * but _bfs handles it cheaply enough.
 */
function _isSolvable(engineState, width, height, maxIter) {
    const engine = new GameEngine(width, height);
    engine.state = JSON.parse(JSON.stringify(engineState));
    return _bfs(engine, maxIter).solved;
}

/**
 * BFS solver for zombie escape levels.
 * Returns: { solved: bool, steps: number, traps: number, path: [{dx,dy}], trivial?: bool }
 */
function solve(layout, maxIter = 5000) {
    const width = layout[0].length;
    const height = layout.length;
    const engine = new GameEngine(width, height);
    engine.loadLevel(layout);
    return _bfs(engine, maxIter);
}

/**
 * Replays a solution path and computes difficulty metrics.
 * For each turn under threat, tests every direction for real solvability
 * (not just immediate survival).
 */
function analyzeDifficulty(layout, path) {
    const width = layout[0].length;
    const height = layout.length;
    const engine = new GameEngine(width, height);
    engine.loadLevel(layout);

    let threatenedTurns = 0;
    let freeTurns = 0;
    let criticalTurns = 0;
    let puzzleTurns = 0;
    let directionChanges = 0;
    let trapTurns = 0;
    let retraps = 0;
    let branchingSum = 0;
    let minBranching = 4;
    let turnsWithAlternatives = 0;
    let wasTrapped = false;  // were zombies trapped last turn?

    for (let i = 0; i < path.length; i++) {
        // Track direction changes
        if (i > 0 && (path[i].dx !== path[i - 1].dx || path[i].dy !== path[i - 1].dy)) {
            directionChanges++;
        }

        const stateBefore = JSON.parse(JSON.stringify(engine.state));
        const zombiesBefore = stateBefore.zombies.map(z => `${z.x},${z.y}`).sort().join('|');

        // Execute the actual move to advance state and check if zombies moved
        engine.state = JSON.parse(JSON.stringify(stateBefore));
        const moveResult = engine.movePlayer(path[i].dx, path[i].dy);
        const zombiesAfter = engine.state.zombies.map(z => `${z.x},${z.y}`).sort().join('|');
        const zombiesMoved = zombiesBefore !== zombiesAfter;

        // Track turns where at least one zombie got trapped
        const trappedThisTurn = (moveResult.trapEvents || 0) > 0;
        if (trappedThisTurn) trapTurns++;

        // Track retraps: zombie was free (moved last turn), now trapped again
        if (trappedThisTurn && !wasTrapped) retraps++;
        wasTrapped = trappedThisTurn;

        if (!zombiesMoved) {
            freeTurns++;
            continue;
        }

        // Threatened turn — count truly solvable directions
        threatenedTurns++;
        let solvableMoves = 0;

        for (const m of DIRECTIONS) {
            const testEngine = new GameEngine(width, height);
            testEngine.state = JSON.parse(JSON.stringify(stateBefore));
            let res = testEngine.movePlayer(m.dx, m.dy);

            if (res.status === 'won') {
                solvableMoves++;
            } else if (res.status !== 'lost') {
                if (_isSolvable(testEngine.state, width, height, 2000)) {
                    solvableMoves++;
                }
            }
        }

        branchingSum += solvableMoves;
        if (solvableMoves < minBranching) minBranching = solvableMoves;
        if (solvableMoves === 1) {
            criticalTurns++;
            // Puzzle turn: critical AND direction changes from previous move
            const isDirectionChange = i === 0 || path[i].dx !== path[i - 1].dx || path[i].dy !== path[i - 1].dy;
            if (isDirectionChange) puzzleTurns++;
        }
        if (solvableMoves > 1) turnsWithAlternatives++;
    }

    const avgBranching = threatenedTurns > 0 ? branchingSum / threatenedTurns : 4;
    const marginOfError = threatenedTurns > 0 ? turnsWithAlternatives / threatenedTurns : 1;
    const threatRatio = path.length > 0 ? threatenedTurns / path.length : 0;
    if (threatenedTurns === 0) minBranching = 4;

    // Composite score: higher = harder
    // - puzzleTurns: critical turns with direction change (avoids straight-line inflation)
    // - retraps: times zombie goes free→trapped (must trap in different spots)
    // - threatenedTurns: pressure from active zombies
    // - avgBranching: fewer solvable options = harder
    const rawScore = (puzzleTurns * 3) + (retraps * 4) + (threatenedTurns * 1) + ((4 - avgBranching) * 2);
    const score = Math.round(rawScore * 100) / 100;

    let difficulty;
    if (score < 4) {
        difficulty = 'beginner';
    } else if (score < 8) {
        difficulty = 'easy';
    } else if (score < 14) {
        difficulty = 'medium';
    } else if (score < 20) {
        difficulty = 'hard';
    } else {
        difficulty = 'expert';
    }

    return {
        threatenedTurns,
        freeTurns,
        criticalTurns,
        puzzleTurns,
        trapTurns,
        retraps,
        directionChanges,
        minBranching,
        threatRatio: Math.round(threatRatio * 100) / 100,
        avgBranching: Math.round(avgBranching * 100) / 100,
        marginOfError: Math.round(marginOfError * 100) / 100,
        score,
        difficulty
    };
}

module.exports = { solve, analyzeDifficulty };
