const { Worker } = require('worker_threads');
const os = require('os');
const path = require('path');
const fs = require('fs');

// --- CLI args ---
const args = process.argv.slice(2);
function getArg(name, defaultVal) {
    const idx = args.indexOf('--' + name);
    if (idx !== -1 && args[idx + 1]) return Number(args[idx + 1]);
    return defaultVal;
}

const totalAttempts = getArg('attempts', 2000);
const targetCount = getArg('target', 50);
const minSteps = getArg('min-steps', 6);
const minTraps = getArg('min-traps', 0);
const maxSteps = getArg('max-steps', Infinity);
const numWorkers = getArg('workers', os.cpus().length);

const { DEFAULT_CONFIG } = require('./level-generator.js');
const config = {
    width: getArg('width', DEFAULT_CONFIG.width),
    height: getArg('height', DEFAULT_CONFIG.height),
    minWalls: getArg('min-walls', DEFAULT_CONFIG.minWalls),
    maxWalls: getArg('max-walls', DEFAULT_CONFIG.maxWalls),
    minZombies: getArg('min-zombies', DEFAULT_CONFIG.minZombies),
    maxZombies: getArg('max-zombies', DEFAULT_CONFIG.maxZombies)
};

const filterCriteria = { minSteps, minTraps, maxSteps };

console.log(`Parallel level generator`);
console.log(`  Workers: ${numWorkers}`);
console.log(`  Total attempts: ${totalAttempts}`);
console.log(`  Target levels: ${targetCount}`);
console.log(`  Filter: steps>${minSteps}, traps>=${minTraps}${maxSteps < Infinity ? `, steps<=${maxSteps}` : ''}`);
console.log(`  Grid: ${config.width}x${config.height}, walls ${config.minWalls}-${config.maxWalls}, zombies ${config.minZombies}-${config.maxZombies}`);
console.log('');

const workerPath = path.join(__dirname, 'worker.js');
const attemptsPerWorker = Math.ceil(totalAttempts / numWorkers);

let completed = 0;
let allResults = [];

const startTime = Date.now();

const workers = [];
for (let i = 0; i < numWorkers; i++) {
    const worker = new Worker(workerPath, {
        workerData: { attemptsPerWorker, config, filterCriteria }
    });

    workers.push(new Promise((resolve, reject) => {
        worker.on('message', (results) => {
            completed++;
            allResults = allResults.concat(results);
            process.stdout.write(`  Worker ${completed}/${numWorkers} done (found ${results.length} levels)\n`);
            resolve();
        });
        worker.on('error', reject);
        worker.on('exit', (code) => {
            if (code !== 0) reject(new Error(`Worker exited with code ${code}`));
        });
    }));
}

Promise.all(workers).then(() => {
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

    // Deduplicate by id hash
    const seen = new Set();
    const unique = [];
    for (const level of allResults) {
        if (!seen.has(level.id)) {
            seen.add(level.id);
            unique.push(level);
        }
    }

    // Sort by difficulty score (desc), then steps (desc)
    unique.sort((a, b) => b.score - a.score || b.steps - a.steps);

    // Take up to target count
    const output = unique.slice(0, targetCount);

    const outPath = path.join(__dirname, 'new_levels.json');
    fs.writeFileSync(outPath, JSON.stringify(output, null, 2));

    // Difficulty breakdown
    const counts = { beginner: 0, easy: 0, medium: 0, hard: 0, expert: 0 };
    for (const lvl of output) counts[lvl.difficulty]++;

    console.log(`\nDone in ${elapsed}s`);
    console.log(`  Total found: ${allResults.length}`);
    console.log(`  Unique: ${unique.length}`);
    console.log(`  Written: ${output.length} levels → ${outPath}`);
    console.log(`  Difficulty: ${Object.entries(counts).map(([k, v]) => `${k}=${v}`).join(' ')}`);
}).catch((err) => {
    console.error('Worker error:', err);
    process.exit(1);
});
