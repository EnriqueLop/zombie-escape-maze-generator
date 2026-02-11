const { solve } = require('./solver.js');
const levels = require('./test-levels.json');

console.log("Verifying Levels...\n");

let passed = 0;
let failed = 0;

levels.forEach((lvl, idx) => {
    const result = solve(lvl.layout, 10000);
    if (result.solved) {
        console.log(`  ✅ Level ${idx + 1} (${lvl.name}) — solvable in ${result.steps} steps`);
        passed++;
    } else {
        console.error(`  ❌ Level ${idx + 1} (${lvl.name}) — IMPOSSIBLE`);
        failed++;
    }
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
