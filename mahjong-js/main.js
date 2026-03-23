// Constants
const ANIMAL_SYMBOLS = ['🐶', '🐱', '🐦', '🐟', '🐢', '🐻'];
const TILES_PER_SYMBOL = 4; // 24 tiles total

// Double Peak Layout (24 tiles)
// [x, y, z] coordinates
const LAYOUT_COORDS = [
    // Peak 1 (Left)
    ...[0, 1, 2].flatMap(x => [0, 1, 2].map(y => [x * 1.1, y * 1.1, 0])), // 9 base
    [0.55, 0.55, 1], [1.65, 0.55, 1], // 2 middle
    [1.1, 1.1, 2], // 1 top

    // Peak 2 (Right, Offset by 3.5 units)
    ...[0, 1, 2].flatMap(x => [0, 1, 2].map(y => [(x + 3.5) * 1.1, y * 1.1, 0])), // 9 base
    [4.05, 0.55, 1], [5.15, 0.55, 1], // 2 middle
    [4.6, 1.1, 2], // 1 top
];

// Game State
let tiles = [];
let selectedTileId = null;
let isDarkTheme = false;

// DOM Elements
const viewport = document.getElementById('tiles-viewport');
const themeBtn = document.getElementById('theme-toggle');
const newGameBtn = document.getElementById('new-game');
const playAgainBtn = document.getElementById('play-again');
const winOverlay = document.getElementById('win-overlay');

/**
 * Mahjong Logic: A tile is free if:
 * 1. No tile is directly on top of it (z+1).
 * 2. It is free on either the left OR the right side at its own layer.
 */
function isTilePosFree(tile, currentTiles) {
    if (tile.removed) return false;

    // 1. Check if any non-removed tile is on top
    const blockingTop = currentTiles.find(t => 
        !t.removed && t.z > tile.z && 
        Math.abs(t.x - tile.x) < 1 && Math.abs(t.y - tile.y) < 1
    );
    if (blockingTop) return false;

    // 2. Check left and right bounds (same layer, overlapping Y)
    const blockingLeft = currentTiles.find(t => 
        !t.removed && t.z === tile.z && t.x < tile.x && 
        Math.abs(t.x - tile.x) < 1.1 && Math.abs(t.y - tile.y) < 1
    );
    
    const blockingRight = currentTiles.find(t => 
        !t.removed && t.z === tile.z && t.x > tile.x && 
        Math.abs(t.x - tile.x) < 1.1 && Math.abs(t.y - tile.y) < 1
    );

    return !(blockingLeft && blockingRight);
}

function initializeBoard() {
    // Reset state
    selectedTileId = null;
    winOverlay.classList.remove('show');
    
    // 1. Create pool of symbols
    let symbolsPool = [];
    ANIMAL_SYMBOLS.forEach(symbol => {
        for (let i = 0; i < TILES_PER_SYMBOL; i++) {
            symbolsPool.push(symbol);
        }
    });
    // Shuffle pool initially
    symbolsPool.sort(() => Math.random() - 0.5);

    // 2. Initialize slots as empty (reverse generation)
    tiles = LAYOUT_COORDS.map((pos, index) => ({
        id: index,
        x: pos[0],
        y: pos[1],
        z: pos[2],
        symbol: null,
        removed: true, 
    }));

    // 3. Reverse generation: fill the board by pairs using only "free" slots
    const tempTiles = [...tiles];
    while (tempTiles.some(t => t.removed)) {
        const freeSlots = tempTiles.filter(t => t.removed && isTilePosFree(t, tempTiles));
        
        if (freeSlots.length < 2) {
            // Fallback for safety (though layout is designed to avoid this)
            const remaining = tempTiles.filter(t => t.removed);
            const slot1 = remaining.splice(Math.floor(Math.random() * remaining.length), 1)[0];
            const slot2 = remaining.splice(Math.floor(Math.random() * remaining.length), 1)[0];
            const sym = symbolsPool.pop();
            slot1.symbol = sym;
            slot1.removed = false;
            slot2.symbol = sym;
            slot2.removed = false;
        } else {
            const idx1 = Math.floor(Math.random() * freeSlots.length);
            const slot1 = freeSlots.splice(idx1, 1)[0];
            const idx2 = Math.floor(Math.random() * freeSlots.length);
            const slot2 = freeSlots.splice(idx2, 1)[0];

            const sym = symbolsPool.pop();
            slot1.symbol = sym;
            slot1.removed = false;
            slot2.symbol = sym;
            slot2.removed = false;
        }
    }

    renderBoard();
}

function handleTileClick(id) {
    const clickedTile = tiles.find(t => t.id === id);
    if (!clickedTile || clickedTile.removed || !isTilePosFree(clickedTile, tiles)) return;

    if (selectedTileId !== null) {
        const selectedTile = tiles.find(t => t.id === selectedTileId);
        
        if (selectedTileId === id) {
            selectedTileId = null;
        } else if (selectedTile.symbol === clickedTile.symbol) {
            // Match found!
            selectedTile.removed = true;
            clickedTile.removed = true;
            selectedTileId = null;

            if (tiles.every(t => t.removed)) {
                winOverlay.classList.add('show');
            }
        } else {
            // Change selection
            selectedTileId = id;
        }
    } else {
        selectedTileId = id;
    }

    renderBoard();
}

function renderBoard() {
    viewport.innerHTML = ''; // Basic full re-render for simplicity in vanilla JS

    tiles.filter(t => !t.removed).forEach(tile => {
        const tileEl = document.createElement('div');
        tileEl.className = 'mahjong-tile';
        
        const isFree = isTilePosFree(tile, tiles);
        const isSelected = selectedTileId === tile.id;

        if (!isFree) tileEl.classList.add('blocked');
        else tileEl.classList.add('free');
        
        if (isSelected) tileEl.classList.add('selected');

        tileEl.classList.add(`layer-${tile.z}`);
        
        // Positioning: Scale relative units to pixels
        // Width: 45px, Height: 60px
        // We use 50x70 units for spacing roughly
        const pixelX = tile.x * 50;
        const pixelY = tile.y * 70;
        
        // 3D Stacking Offset
        // Higher layers are shifted slightly up and left
        const offsetX = tile.z * -4;
        const offsetY = tile.z * -4;

        tileEl.style.left = `${pixelX + offsetX}px`;
        tileEl.style.top = `${pixelY + offsetY}px`;
        tileEl.innerText = tile.symbol;
        
        tileEl.addEventListener('click', () => handleTileClick(tile.id));
        viewport.appendChild(tileEl);
    });
}

// Event Listeners
themeBtn.addEventListener('click', () => {
    isDarkTheme = !isDarkTheme;
    document.body.setAttribute('data-theme', isDarkTheme ? 'dark' : 'light');
});

newGameBtn.addEventListener('click', initializeBoard);
playAgainBtn.addEventListener('click', initializeBoard);

// Initialization
initializeBoard();
console.log('Mahjong JS Initialized');
