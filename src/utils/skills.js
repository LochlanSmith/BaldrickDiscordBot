// src/utils/skills.js
const path = require('path');
const fs = require('fs');

const SKILLS = {
    WOODCUTTING: 'woodcutting',
    FISHING: 'fishing',
    FIREMAKING: 'firemaking',
    COOKING: 'cooking'
};

// Strict OSRS-style XP & Level scaling
const RARITY_SCALING = {
    'Common':    { levelReq: 1,  fishXp: 10,  cookXp: 15,  stopBurnLevel: 30 },
    'Uncommon':  { levelReq: 15, fishXp: 20,  cookXp: 30,  stopBurnLevel: 45 },
    'Rare':      { levelReq: 35, fishXp: 50,  cookXp: 70,  stopBurnLevel: 65 },
    'Epic':      { levelReq: 60, fishXp: 100, cookXp: 140, stopBurnLevel: 85 },
    'Legendary': { levelReq: 85, fishXp: 200, cookXp: 300, stopBurnLevel: 99 }
};

// Dynamically load all fish from src/items/fish directory
function loadFishData() {
    const fishItems = [];
    const fishDir = path.join(__dirname, '../items/fish');

    if (fs.existsSync(fishDir)) {
        const files = fs.readdirSync(fishDir).filter(file => file.endsWith('.js'));
        for (const file of files) {
            const fish = require(path.join(fishDir, file));
            const items = fish.id ? [fish] : Object.values(fish);
            fishItems.push(...items);
        }
    }
    return fishItems;
}

const allFish = loadFishData();

// Map fish into Fishing skill data
const fishingItems = allFish.map(fish => {
    const scale = RARITY_SCALING[fish.rarity] || RARITY_SCALING['Common'];
    return {
        id: fish.id,
        name: fish.name,
        rarity: fish.rarity || 'Common',
        levelReq: scale.levelReq,
        xp: scale.fishXp
    };
});

// Map fish into Cooking skill data
const cookingItems = allFish.map(fish => {
    const scale = RARITY_SCALING[fish.rarity] || RARITY_SCALING['Common'];
    return {
        rawId: fish.id,
        cookedId: `cooked_${fish.id}`,
        name: `Cooked ${fish.name}`,
        rarity: fish.rarity || 'Common',
        levelReq: scale.levelReq,
        xp: scale.cookXp,
        stopBurnLevel: scale.stopBurnLevel
    };
});

const SKILL_DATA = {
    [SKILLS.WOODCUTTING]: {
        name: 'Woodcutting',
        emoji: '🪓',
        items: [
            { id: 'normal_log', name: 'Normal Log', levelReq: 1, xp: 25 },
            { id: 'oak_log', name: 'Oak Log', levelReq: 15, xp: 37.5 },
            { id: 'willow_log', name: 'Willow Log', levelReq: 35, xp: 67.5 },
            { id: 'teak_log', name: 'Teak Log', levelReq: 60, xp: 100 },
            { id: 'dragon_heartwood_log', name: 'Dragon Heartwood Log', levelReq: 85, xp: 250 }
        ]
    },
    [SKILLS.FISHING]: {
        name: 'Fishing',
        emoji: '🎣',
        items: fishingItems
    },
    [SKILLS.FIREMAKING]: {
        name: 'Firemaking',
        emoji: '🔥',
        items: [
            { id: 'normal_log', name: 'Normal Log', levelReq: 1, xp: 40 },
            { id: 'oak_log', name: 'Oak Log', levelReq: 15, xp: 60 },
            { id: 'willow_log', name: 'Willow Log', levelReq: 35, xp: 90 },
            { id: 'teak_log', name: 'Teak Log', levelReq: 60, xp: 135 },
            { id: 'dragon_heartwood_log', name: 'Dragon Heartwood Log', levelReq: 85, xp: 300 }
        ]
    },
    [SKILLS.COOKING]: {
        name: 'Cooking',
        emoji: '🍳',
        items: cookingItems
    }
};

module.exports = {
    SKILLS,
    SKILL_DATA
};