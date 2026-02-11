const fs = require('fs');
const { solve } = require('./solver.js');
const { generateRandomLayout } = require('./level-generator.js');

console.log("Generating batch...");
let levels = [];
let attempts = 0;

while (levels.length < 10 && attempts < 2000) {
    attempts++;
    let layout = generateRandomLayout();
    let res = solve(layout);

    if (res.solved && !res.trivial && res.steps > 6 && res.traps > 0) {
        levels.push({
            layout: layout,
            steps: res.steps,
            traps: res.traps
        });
        process.stdout.write(".");
    }
}
console.log(`\nGenerated ${levels.length} levels.`);
fs.writeFileSync('new_levels.json', JSON.stringify(levels, null, 2));
