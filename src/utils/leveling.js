/**
 * src/utils/leveling.js
 * Infinite Leveling System (No Level Cap)
 */

// Pre-calculate levels 1-100 for instant lookup during common gameplay
const PRECALC_LIMIT = 100;
const XP_TABLE = [0]; // Index 0 unused, Index 1 = Level 1 (0 XP)

(function generateInitialXpTable() {
    let points = 0;
    XP_TABLE[1] = 0;
    for (let l = 1; l < PRECALC_LIMIT; l++) {
        points += Math.floor(l + 300 * Math.pow(2, l / 7));
        XP_TABLE[l + 1] = Math.floor(points / 4);
    }
})();

/**
 * Calculates the exact cumulative XP required to reach any specific level (1 to Infinity).
 */
function getXpForLevel(level) {
    if (level <= 1) return 0;
    
    // Fast path: pull from precalculated array
    if (level <= PRECALC_LIMIT) {
        return XP_TABLE[level];
    }

    // Dynamic path for uncapped levels beyond 100
    let points = 0;
    for (let l = 1; l < level; l++) {
        points += Math.floor(l + 300 * Math.pow(2, l / 7));
    }
    return Math.floor(points / 4);
}

/**
 * Converts total accumulated XP into the user's current level (Uncapped).
 */
function getLevelFromXp(xp) {
    if (!xp || xp <= 0) return 1;

    let level = 1;
    // Fast check within precalculated range
    while (level < PRECALC_LIMIT && xp >= XP_TABLE[level + 1]) {
        level++;
    }

    // Continue checking into uncapped levels if XP exceeds precalculated bounds
    if (level === PRECALC_LIMIT) {
        while (xp >= getXpForLevel(level + 1)) {
            level++;
        }
    }

    return level;
}

/**
 * Gets detailed level progress for UI embeds or status messages.
 */
function getLevelProgress(xp) {
    const currentLevel = getLevelFromXp(xp);
    const currentLevelXp = getXpForLevel(currentLevel);
    const nextLevelXp = getXpForLevel(currentLevel + 1);
    
    const xpInLevel = xp - currentLevelXp;
    const xpNeededForLevel = nextLevelXp - currentLevelXp;
    const percent = Math.min(100, Math.floor((xpInLevel / xpNeededForLevel) * 100));

    return {
        level: currentLevel,
        currentXp: xp,
        xpForCurrentLevel: currentLevelXp,
        xpForNextLevel: nextLevelXp,
        xpRemaining: nextLevelXp - xp,
        percent
    };
}

module.exports = {
    getXpForLevel,
    getLevelFromXp,
    getLevelProgress
};