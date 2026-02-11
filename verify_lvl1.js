const { solve } = require('./solver.js');

const LEVEL_1 = [
    "##########",
    "#P..E....#", // Player close to Exit
    "#######..#", // Wall protecting top
    "#........#",
    "#........#",
    "#.....Z..#", // Zombie far away
    "#........#",
    "#........#",
    "##########",
    "##########"
];

console.log("Verifying Level 1...");
let res = solve(LEVEL_1);
console.log(res);
