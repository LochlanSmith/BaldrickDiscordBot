const lakeFish = require('./fish/lake.js');
const riverFish = require('./fish/river.js');
const oceanFish = require('./fish/ocean.js');
const deepSeaFish = require('./fish/deep_sea.js');
const junkItems = require('./junk.js');
const miscItems = require('./misc.js');
const treasureItems = require('./treasure.js');
const chestItems = require('./chest.js'); // ADDED THIS IMPORT

const listify = (data) => {
    if (!data) return [];
    return Array.isArray(data) ? data : Object.values(data);
};

const allItems = [
    ...listify(lakeFish).map(i => ({ ...i, category: 'fish' })),
    ...listify(riverFish).map(i => ({ ...i, category: 'fish' })),
    ...listify(oceanFish).map(i => ({ ...i, category: 'fish' })),
    ...listify(deepSeaFish).map(i => ({ ...i, category: 'fish' })),
    ...listify(junkItems).map(i => ({ ...i, category: 'junk' })),
    ...listify(miscItems).map(i => ({ ...i, category: 'misc' })),
    ...listify(treasureItems).map(i => ({ ...i, category: 'treasure' })),
    ...listify(chestItems).map(i => ({ ...i, category: 'loot' })) // ADDED THIS TO ARRAY
];

const itemMap = new Map();

allItems.forEach(item => {
    // 1. Map by the internal ID (e.g., 'vampire_squid')
    if (item.id) {
        itemMap.set(item.id.toLowerCase(), item);
    }
    // 2. Map by the Name (e.g., 'Vampire Squid') for database lookups
    if (item.name) {
        itemMap.set(item.name, item);
    }
});

/**
 * Get an item by its ID or its Display Name
 * @param {string} searchString 
 */
const getItem = (searchString) => {
    if (!searchString) return null;
    
    // Try ID first (case-insensitive), then fallback to the exact name
    return itemMap.get(searchString.toLowerCase()) || itemMap.get(searchString);
};

module.exports = {
    allItems,
    getItem
};