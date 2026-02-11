const { Worker } = require('worker_threads');
const os = require('os');
const path = require('path');
const fs = require('fs');

const PER_TIER = 100;
const TIERS = ['beginner', 'easy', 'medium', 'hard', 'expert'];
const NUM_WORKERS = os.cpus().length;
const workerPath = path.join(__dirname, 'worker.js');

// Generation waves: different configs to target different difficulty tiers
// Expert levels come from tight corridors (1-2 zombies + many walls), not many zombies
const WAVES = [
    { label: '1 zombie, many walls',     attempts: 30000,  config: { minZombies: 1, maxZombies: 1, minWalls: 30, maxWalls: 45 } },
    { label: '1-2 zombies, dense walls', attempts: 40000,  config: { minZombies: 1, maxZombies: 2, minWalls: 27, maxWalls: 42 } },
    { label: '2 zombies, medium walls',  attempts: 30000,  config: { minZombies: 2, maxZombies: 2, minWalls: 22, maxWalls: 38 } },
    { label: '2-3 zombies',             attempts: 30000,  config: { minZombies: 2, maxZombies: 3, minWalls: 18, maxWalls: 33 } },
    { label: '3-4 zombies, fewer walls', attempts: 30000,  config: { minZombies: 3, maxZombies: 4, minWalls: 15, maxWalls: 30 } },
];

const { DEFAULT_CONFIG } = require('./level-generator.js');
const BASE_CONFIG = { width: DEFAULT_CONFIG.width, height: DEFAULT_CONFIG.height };
const filterCriteria = { minSteps: 4, minTraps: 0, maxSteps: Infinity };

const catalog = {};
TIERS.forEach(t => catalog[t] = new Map());

function tierFull(tier) { return catalog[tier].size >= PER_TIER; }
function allFull() { return TIERS.every(tierFull); }
function statusLine() {
    return TIERS.map(t => `${t}=${catalog[t].size}`).join(' ');
}

function runWave(wave) {
    const config = { ...BASE_CONFIG, ...wave.config };
    const attemptsPerWorker = Math.ceil(wave.attempts / NUM_WORKERS);

    return new Promise((resolve, reject) => {
        let completed = 0;
        let waveResults = [];
        const workers = [];

        for (let i = 0; i < NUM_WORKERS; i++) {
            const worker = new Worker(workerPath, {
                workerData: { attemptsPerWorker, config, filterCriteria }
            });

            workers.push(new Promise((res, rej) => {
                worker.on('message', (results) => {
                    completed++;
                    waveResults = waveResults.concat(results);
                    res();
                });
                worker.on('error', rej);
                worker.on('exit', (code) => {
                    if (code !== 0) rej(new Error(`Worker exited with code ${code}`));
                });
            }));
        }

        Promise.all(workers).then(() => {
            // Add results to catalog (skip duplicates and full tiers)
            let added = 0;
            for (const level of waveResults) {
                const tier = level.difficulty;
                if (tierFull(tier)) continue;
                if (catalog[tier].has(level.id)) continue;
                catalog[tier].set(level.id, level);
                added++;
            }
            resolve({ total: waveResults.length, added });
        }).catch(reject);
    });
}

async function main() {
    const startTime = Date.now();
    console.log(`Generating catalog: ${PER_TIER} levels x ${TIERS.length} tiers = ${PER_TIER * TIERS.length} levels`);
    console.log(`Workers: ${NUM_WORKERS}\n`);

    for (const wave of WAVES) {
        if (allFull()) break;

        console.log(`Wave: ${wave.label} (${wave.attempts} attempts)`);
        const { total, added } = await runWave(wave);
        console.log(`  Found ${total}, added ${added} → ${statusLine()}`);

        if (allFull()) {
            console.log('\nAll tiers full!');
            break;
        }
    }

    // Build output
    const output = {};
    let totalLevels = 0;
    console.log('\n=== CATALOG ===');
    for (const tier of TIERS) {
        const levels = [...catalog[tier].values()]
            .sort((a, b) => a.score - b.score);
        output[tier] = levels;
        totalLevels += levels.length;
        console.log(`  ${tier}: ${levels.length} levels (score ${levels[0]?.score ?? '-'} to ${levels[levels.length - 1]?.score ?? '-'})`);
    }

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    const outPath = path.join(__dirname, 'catalog.json');
    fs.writeFileSync(outPath, JSON.stringify(output, null, 2));
    console.log(`\nDone in ${elapsed}s — ${totalLevels} levels → ${outPath}`);

    // Warn about unfilled tiers
    const missing = TIERS.filter(t => catalog[t].size < PER_TIER);
    if (missing.length > 0) {
        console.log(`\nWARNING: Tiers not full: ${missing.map(t => `${t}(${catalog[t].size}/${PER_TIER})`).join(', ')}`);
    }
}

main().catch(err => { console.error(err); process.exit(1); });
