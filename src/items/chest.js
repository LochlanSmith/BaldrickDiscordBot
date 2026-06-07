const treasureValue = 0; // Value for special items/keys
const rarityTier = 'Treasure';

module.exports = {
    // --- TREASURE (The Ocean Key) ---
    'carbon_fiber_rod': { 
        id: 'carbon_fiber_rod', 
        name: 'Carbon Fiber Rod', 
        emoji: '🎣', 
        rarity: rarityTier, 
        value: treasureValue, 
        description: 'A cutting-edge rod. Its high-tensile strength allows for Ocean fishing.' 
    },

    // --- LEGENDARY ($20,000) ---
    'gold_ingot': { 
        id: 'gold_ingot', 
        name: 'Heavy Gold Ingot', 
        emoji: '🧱', 
        rarity: 'Legendary', 
        value: 20000, 
        description: 'Pure 24k gold. The absolute jackpot of the deep.' 
    },

    // --- EPIC ($7,500) ---
    'pearl_necklace': { 
        id: 'pearl_necklace', 
        name: 'Black Pearl String', 
        emoji: '📿', 
        rarity: 'Epic', 
        value: 7500, 
        description: 'Rare black pearls that cover the cost of any trip and then some.' 
    },

    // --- RARE ($2,000) ---
    'nautical_compass': { 
        id: 'nautical_compass', 
        name: 'Antique Compass', 
        emoji: '🧭', 
        rarity: 'Rare', 
        value: 2000, 
        description: 'A major find! This brass instrument is highly sought after by collectors.' 
    },

    // --- UNCOMMON ($250) ---
    'silver_doubloon': { 
        id: 'silver_doubloon', 
        name: 'Silver Doubloon', 
        emoji: '🪙', 
        rarity: 'Uncommon', 
        value: 250, 
        description: 'A solid silver coin. A very respectable consolation prize.' 
    },

    // --- COMMON ($40) ---
    'rusty_hook': { 
        id: 'rusty_hook', 
        name: 'Rusty Hook', 
        emoji: '🪝', 
        rarity: 'Common', 
        value: 40, 
        description: 'Scrap metal with a high floor value.' 
    },
    'sea_glass': { 
        id: 'sea_glass', 
        name: 'Frosted Sea Glass', 
        emoji: '💎', 
        rarity: 'Common', 
        value: 40, 
        description: 'Weathered glass shards found in the silt.' 
    }
};