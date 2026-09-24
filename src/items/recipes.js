module.exports = {
    cooking: {
        // --- FISH RECIPES (Rarity-Based) ---
        cooked_common_fish: {
            id: 'cooked_bass',
            name: 'Cooked Common Fish',
            levelReq: 1,
            firemakingReq: 1,
            xp: 15,
            firemakingXp: 10,
            ingredients: [
                { rarity: 'Common', qty: 1 },
                { id: 'normal_log', name: 'Normal Log', qty: 1 }
            ]
        },
        cooked_uncommon_fish: {
            id: 'cooked_trout',
            name: 'Cooked Uncommon Fish',
            levelReq: 15,
            firemakingReq: 10,
            xp: 35,
            firemakingXp: 20,
            ingredients: [
                { rarity: 'Uncommon', qty: 1 },
                { id: 'normal_log', name: 'Normal Log', qty: 1 }
            ]
        },
        cooked_rare_fish: {
            id: 'cooked_salmon',
            name: 'Cooked Rare Fish',
            levelReq: 35,
            firemakingReq: 25,
            xp: 80,
            firemakingXp: 45,
            ingredients: [
                { rarity: 'Rare', qty: 1 },
                { id: 'oak_log', name: 'Oak Log', qty: 1 }
            ]
        },
        cooked_epic_fish: {
            id: 'cooked_swordfish',
            name: 'Cooked Epic Fish',
            levelReq: 60,
            firemakingReq: 45,
            xp: 160,
            firemakingXp: 90,
            ingredients: [
                { rarity: 'Epic', qty: 1 },
                { id: 'willow_log', name: 'Willow Log', qty: 1 }
            ]
        },
        cooked_legendary_fish: {
            id: 'cooked_shark',
            name: 'Cooked Legendary Fish',
            levelReq: 85,
            firemakingReq: 70,
            xp: 350,
            firemakingXp: 180,
            ingredients: [
                { rarity: 'Legendary', qty: 1 },
                { id: 'yew_log', name: 'Yew Log', qty: 1 }
            ]
        },

        // --- SPECIAL / COMPOUND RECIPES (Item ID-Based) ---
        berry_pie: {
            id: 'berry_pie',
            name: 'Berry Pie',
            levelReq: 20,
            firemakingReq: 15,
            xp: 50,
            firemakingXp: 30,
            ingredients: [
                { id: 'wild_berries', name: 'Wild Berries', qty: 3 },
                { id: 'normal_log', name: 'Normal Log', qty: 1 }
            ]
        },
        mushroom_stew: {
            id: 'mushroom_stew',
            name: 'Mushroom Stew',
            levelReq: 30,
            firemakingReq: 25,
            xp: 75,
            firemakingXp: 45,
            ingredients: [
                { id: 'red_mushroom', name: 'Red Mushroom', qty: 2 },
                { id: 'wild_herb', name: 'Wild Herb', qty: 1 },
                { id: 'oak_log', name: 'Oak Log', qty: 1 }
            ]
        },
        fisherman_feast: {
            id: 'fisherman_feast',
            name: 'Fisherman\'s Feast',
            levelReq: 50,
            firemakingReq: 45,
            xp: 180,
            firemakingXp: 100,
            ingredients: [
                { rarity: 'Common', qty: 2 },
                { rarity: 'Uncommon', qty: 1 },
                { id: 'wild_herb', name: 'Wild Herb', qty: 2 },
                { id: 'willow_log', name: 'Willow Log', qty: 1 }
            ]
        }
    },

    smithing: {
        // --- BARS (Smelting Ores) ---
        bronze_bar: {
            id: 'bronze_bar',
            name: 'Bronze Bar',
            levelReq: 1,
            xp: 12.5,
            ingredients: [
                { id: 'copper_ore', name: 'Copper Ore', qty: 1 },
                { id: 'tin_ore', name: 'Tin Ore', qty: 1 }
            ]
        },
        iron_bar: {
            id: 'iron_bar',
            name: 'Iron Bar',
            levelReq: 15,
            xp: 25,
            ingredients: [
                { id: 'iron_ore', name: 'Iron Ore', qty: 1 }
            ]
        },
        gold_bar: {
            id: 'gold_bar',
            name: 'Gold Bar',
            levelReq: 40,
            xp: 56.2,
            ingredients: [
                { id: 'gold_ore', name: 'Gold Ore', qty: 1 }
            ]
        },
        mithril_bar: {
            id: 'mithril_bar',
            name: 'Mithril Bar',
            levelReq: 60,
            xp: 100,
            ingredients: [
                { id: 'mithril_ore', name: 'Mithril Ore', qty: 2 }
            ]
        },

        // --- BRONZE GEAR ---
        bronze_shortsword: {
            id: 'bronze_shortsword',
            name: 'Bronze Shortsword',
            levelReq: 5,
            xp: 25,
            ingredients: [
                { id: 'bronze_bar', name: 'Bronze Bar', qty: 2 }
            ]
        },
        bronze_platebody: {
            id: 'bronze_platebody',
            name: 'Bronze Platebody',
            levelReq: 12,
            xp: 62.5,
            ingredients: [
                { id: 'bronze_bar', name: 'Bronze Bar', qty: 5 }
            ]
        },

        // --- IRON GEAR ---
        iron_broadsword: {
            id: 'iron_broadsword',
            name: 'Iron Broadsword',
            levelReq: 20,
            xp: 50,
            ingredients: [
                { id: 'iron_bar', name: 'Iron Bar', qty: 2 }
            ]
        },
        iron_platebody: {
            id: 'iron_platebody',
            name: 'Iron Platebody',
            levelReq: 30,
            xp: 125,
            ingredients: [
                { id: 'iron_bar', name: 'Iron Bar', qty: 5 }
            ]
        },

        // --- MITHRIL GEAR ---
        mithril_pickaxe: {
            id: 'mithril_pickaxe',
            name: 'Mithril Pickaxe',
            levelReq: 65,
            xp: 300,
            ingredients: [
                { id: 'mithril_bar', name: 'Mithril Bar', qty: 3 }
            ]
        }
    }
};