// src/items.js
const fs = require('fs');
const path = require('path');

// 1. Direct item definitions (your default items)
const defaultItems = {
    'sphere': { 
        id: 'sphere',
        name: 'Blue Sphere', 
        emoji: '🔵', 
        value: 100,
        description: 'A smooth, perfectly round object.' 
    },
    'pyramid': { 
        id: 'pyramid',
        name: 'Golden Pyramid', 
        emoji: '🔺', 
        value: 500,
        description: 'A sharp, triangular relic.' 
    },
    'cube': { 
        id: 'cube',
        name: 'Green Cube', 
        emoji: '🟩', 
        value: 250,
        description: 'A heavy, solid block.' 
    },
    'star': {
        id: 'star',
        name: 'Yellow Star',
        emoji: '⭐',
        value: 1000,
        description: 'A bright, five-pointed shape.'
    }
};

// Master storage object
const itemsRegistry = { ...defaultItems };

// 2. Dynamic loader function to automatically pull items from a /src/items/ subfolder if it exists
function loadItemsFromSubfolder() {
    const subfolderPath = path.join(__dirname, 'items');
    
    if (!fs.existsSync(subfolderPath)) return;

    const files = fs.readdirSync(subfolderPath);
    for (const file of files) {
        const fullPath = path.join(subfolderPath, file);
        const stat = fs.lstatSync(fullPath);

        if (stat.isDirectory()) {
            // Recursive check for nested folders (e.g., src/items/fish/)
            loadDirectory(fullPath);
        } else if (file.endsWith('.js')) {
            registerFileItems(fullPath);
        }
    }
}

function loadDirectory(dir) {
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const fullPath = path.join(dir, file);
        if (fs.lstatSync(fullPath).isDirectory()) {
            loadDirectory(fullPath);
        } else if (file.endsWith('.js')) {
            registerFileItems(fullPath);
        }
    }
}

function registerFileItems(filePath) {
    try {
        const exported = require(filePath);
        if (!exported) return;

        if (Array.isArray(exported)) {
            for (const item of exported) {
                if (item && item.id) itemsRegistry[item.id] = item;
            }
        } else if (typeof exported === 'object') {
            if (exported.id && typeof exported.id === 'string') {
                itemsRegistry[exported.id] = exported;
            } else {
                for (const [key, itemData] of Object.entries(exported)) {
                    if (itemData && typeof itemData === 'object') {
                        const itemId = itemData.id || key;
                        itemsRegistry[itemId] = { id: itemId, ...itemData };
                    }
                }
            }
        }
    } catch (err) {
        console.error(`⚠️ Failed to load item file ${filePath}:`, err.message);
    }
}

// Run the scan for any subfolder items (like axes.js or logs.js)
loadItemsFromSubfolder();

/**
 * Fetch an item by ID (case-insensitive)
 * @param {string} itemId 
 * @returns {object|null}
 */
function getItem(itemId) {
    if (!itemId) return null;
    const cleanId = itemId.toLowerCase();
    return itemsRegistry[cleanId] || itemsRegistry[itemId] || null;
}

module.exports = {
    itemsRegistry,
    getItem,
    allItems: Object.values(itemsRegistry) // Helpful if commands need an array
};