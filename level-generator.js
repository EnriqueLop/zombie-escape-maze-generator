const DEFAULT_CONFIG = {
    width: 15,
    height: 10,
    minWalls: 20,
    maxWalls: 35,
    minZombies: 1,
    maxZombies: 2
};

function generateRandomLayout(config = {}) {
    const cfg = { ...DEFAULT_CONFIG, ...config };

    let layout = [];
    for (let y = 0; y < cfg.height; y++) layout.push(new Array(cfg.width).fill('.'));

    function set(x, y, char) { layout[y][x] = char; }
    function isEmpty(x, y) { return layout[y][x] === '.'; }
    function rnd(max) { return Math.floor(Math.random() * max); }

    let px = rnd(Math.floor(cfg.width / 3));
    let py = rnd(cfg.height);
    set(px, py, 'P');

    let ex = cfg.width - 1 - rnd(Math.floor(cfg.width / 3));
    let ey = rnd(cfg.height);
    set(ex, ey, 'E');

    let nWalls = cfg.minWalls + rnd(cfg.maxWalls - cfg.minWalls);
    for (let i = 0; i < nWalls; i++) {
        let wx = rnd(cfg.width), wy = rnd(cfg.height);
        if (isEmpty(wx, wy)) set(wx, wy, '#');
    }

    let nZombies = cfg.minZombies + rnd(cfg.maxZombies - cfg.minZombies + 1);
    for (let i = 0; i < nZombies; i++) {
        let placed = false;
        let tries = 0;
        while (!placed && tries < 50) {
            tries++;
            let zx = rnd(cfg.width), zy = rnd(cfg.height);
            if (Math.abs(zx - px) + Math.abs(zy - py) > 4 && isEmpty(zx, zy)) {
                set(zx, zy, 'Z');
                placed = true;
            }
        }
    }

    return layout.map(row => row.join(''));
}

module.exports = { generateRandomLayout, DEFAULT_CONFIG };
