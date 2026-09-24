module.exports = {
    mining: {
        skillName: 'mining',
        verb: 'Mining',
        toolEmoji: '⛏️',
        color: '#7f8c8d',
        nodes: {
            copper: {
                id: 'copper_ore',
                name: 'Copper Ore',
                category: 'ore',
                levelReq: 1,
                xp: 15,
                value: 12,
                emoji: '🟤'
            },
            tin: {
                id: 'tin_ore',
                name: 'Tin Ore',
                category: 'ore',
                levelReq: 1,
                xp: 15,
                value: 12,
                emoji: '⚪'
            },
            iron: {
                id: 'iron_ore',
                name: 'Iron Ore',
                category: 'ore',
                levelReq: 15,
                xp: 35,
                value: 40,
                emoji: '🩶'
            },
            gold: {
                id: 'gold_ore',
                name: 'Gold Ore',
                category: 'ore',
                levelReq: 40,
                xp: 65,
                value: 120,
                emoji: '🟡'
            },
            mithril: {
                id: 'mithril_ore',
                name: 'Mithril Ore',
                category: 'ore',
                levelReq: 60,
                xp: 140,
                value: 300,
                emoji: '🔵'
            }
        }
    },
    woodcutting: {
        skillName: 'woodcutting',
        verb: 'Chopping',
        toolEmoji: '🪓',
        color: '#27ae60',
        nodes: {
            normal: {
                id: 'normal_log',
                name: 'Normal Log',
                category: 'log',
                levelReq: 1,
                xp: 15,
                value: 10,
                emoji: '🪵'
            },
            oak: {
                id: 'oak_log',
                name: 'Oak Log',
                category: 'log',
                levelReq: 15,
                xp: 30,
                value: 25,
                emoji: '🌳'
            },
            willow: {
                id: 'willow_log',
                name: 'Willow Log',
                category: 'log',
                levelReq: 30,
                xp: 60,
                value: 40,
                emoji: '🌿'
            },
            teak: {
                id: 'teak_log',
                name: 'Teak Log',
                category: 'log',
                levelReq: 50,
                xp: 100,
                value: 60,
                emoji: '🪻'
            },
            yew: {
                id: 'yew_log',
                name: 'Yew Log',
                category: 'log',
                levelReq: 60,
                xp: 175,
                value: 120,
                emoji: '🌲'
            }
        }
    },
    foraging: {
        skillName: 'foraging',
        verb: 'Foraging',
        toolEmoji: '🧺',
        color: '#e67e22',
        nodes: {
            berries: {
                id: 'wild_berries',
                name: 'Wild Berries',
                category: 'herb',
                levelReq: 1,
                xp: 10,
                value: 8,
                emoji: '🫐'
            },
            mushrooms: {
                id: 'red_mushroom',
                name: 'Red Mushroom',
                category: 'herb',
                levelReq: 10,
                xp: 25,
                value: 20,
                emoji: '🍄'
            },
            herb: {
                id: 'wild_herb',
                name: 'Wild Herb',
                category: 'herb',
                levelReq: 25,
                xp: 50,
                value: 45,
                emoji: '🌿'
            },
            ginseng: {
                id: 'ginseng_root',
                name: 'Ginseng Root',
                category: 'herb',
                levelReq: 45,
                xp: 110,
                value: 110,
                emoji: '🫚'
            }
        }
    }
};