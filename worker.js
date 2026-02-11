const { parentPort, workerData } = require('worker_threads');
const crypto = require('crypto');
const { solve, analyzeDifficulty } = require('./solver.js');
const { generateRandomLayout } = require('./level-generator.js');

const { attemptsPerWorker, config, filterCriteria } = workerData;

const minSteps = filterCriteria.minSteps || 6;
const minTraps = filterCriteria.minTraps || 0;
const maxSteps = filterCriteria.maxSteps || Infinity;

const results = [];

for (let i = 0; i < attemptsPerWorker; i++) {
    let layout = generateRandomLayout(config);
    let res = solve(layout);

    if (res.solved && !res.trivial &&
        res.steps > minSteps && res.steps <= maxSteps &&
        res.traps >= minTraps) {
        const analysis = analyzeDifficulty(layout, res.path);
        const id = crypto.createHash('sha256').update(layout.join('\n')).digest('hex').slice(0, 12);
        results.push({
            id,
            layout,
            steps: res.steps,
            traps: res.traps,
            ...analysis
        });
    }
}

parentPort.postMessage(results);
