const lakeFish = require('./fish/lake.js');
const riverFish = require('./fish/river.js');
const oceanFish = require('./fish/ocean.js');
const deepSeaFish = require('./fish/deep_sea.js');
const junkItems = require('./junk.js');
const miscItems = require('./misc.js');
const treasureItems = require('./treasure.js');
const chestItems = require('./chest.js');
const logItems = require('./logs.js');
const axeItems = require('./axes.js');
const oreItems = require('./ores.js');
const pickaxeItems = require('./pickaxes.js');
const barItems = require('./bars.js');
const foragingItems = require('./foraging.js');
const foodItems = require('./food.js');
const equipmentItems = require('./equipment.js');

const listify = (data) => {
    if (!data) return [];
    return Array.isArray(data) ? data : Object.values(data);
};

// Raw Fish Arrays
const rawFish = [
    ...listify(lakeFish),
    ...listify(riverFish),
    ...listify(oceanFish),
    ...listify(deepSeaFish)
];

// Dynamically generate cooked fish items so you don't have to write them manually
const cookedFish = rawFish.map(fish => ({
    id: `cooked_${fish.id}`,
    name: `Cooked ${fish.name}`,
    category: 'food',
    value: Math.floor((fish.value || 10) * 1.8), // Auto-scale value
    emoji: '🍖'
}));

const allItems = [
    ...rawFish.map(i => ({ ...i, category: 'fish' })),
    ...cookedFish,
    ...listify(junkItems).map(i => ({ ...i, category: 'junk' })),
    ...listify(miscItems).map(i => ({ ...i, category: 'misc' })),
    ...listify(treasureItems).map(i => ({ ...i, category: 'treasure' })),
    ...listify(chestItems).map(i => ({ ...i, category: 'loot' })),
    ...listify(logItems).map(i => ({ ...i, category: 'log' })),
    ...listify(axeItems).map(i => ({ ...i, category: 'tool' })),
    ...listify(oreItems).map(i => ({ ...i, category: 'ore' })),
    ...listify(pickaxeItems).map(i => ({ ...i, category: 'tool' })),
    ...listify(barItems).map(i => ({ ...i, category: 'bar' })),
    ...listify(foragingItems).map(i => ({ ...i, category: 'herb' })),
    ...listify(foodItems).map(i => ({ ...i, category: 'food' })),
    ...listify(equipmentItems).map(i => ({ ...i, category: 'equipment' }))
];

const itemMap = new Map();

allItems.forEach(item => {
    if (item.id) {
        itemMap.set(item.id.toLowerCase(), item);
    }
    if (item.name) {
        itemMap.set(item.name.toLowerCase(), item);
    }
});

/**
 * Get an item by its ID or its Display Name
 * @param {string} searchString 
 */
const getItem = (searchString) => {
    if (!searchString) return null;
    return itemMap.get(searchString.toLowerCase()) || null;
};

module.exports = {
    allItems,
    getItem
};