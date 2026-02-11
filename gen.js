const { solve } = require('./solver.js');
const { generateRandomLayout } = require('./level-generator.js');

const { DEFAULT_CONFIG } = require('./level-generator.js');

const GEN_CONFIG = {
    batchSize: 100,
    ...DEFAULT_CONFIG
};

(function main() {
    console.log(`Generating ${GEN_CONFIG.batchSize} candidates...`);
    let successful = [];

    for (let i = 0; i < GEN_CONFIG.batchSize; i++) {
        let layout = generateRandomLayout(GEN_CONFIG);
        let result = solve(layout);

        if (result.solved && result.steps > 6 && result.traps > 0) {
            successful.push({
                layout,
                metrics: result
            });
        }
    }

    console.log(`Found ${successful.length} playable levels.`);

    successful.sort((a, b) => b.metrics.traps - a.metrics.traps);

    successful.slice(0, 5).forEach((lvl, idx) => {
        console.log(`\n--- Level Candidate ${idx + 1} (Steps: ${lvl.metrics.steps}, Traps: ${lvl.metrics.traps}) ---`);
        console.log(lvl.layout);
    });
})();
