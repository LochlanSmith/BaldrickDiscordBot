const Database = require('better-sqlite3');
const path = require('path');
const db = new Database(path.join(__dirname, '../data.db'));
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');

// --- DATABASE INITIALIZATION ---
db.prepare(`
CREATE TABLE IF NOT EXISTS users (
    user_id TEXT,
    guild_id TEXT,
    balance INTEGER DEFAULT 1000,
    location TEXT DEFAULT 'lake',
    equipped_id TEXT DEFAULT NULL,
    equipped_axe_id TEXT DEFAULT NULL,
    equipped_pickaxe_id TEXT DEFAULT NULL,
    is_fishing INTEGER DEFAULT 0,
    total_spent INTEGER DEFAULT 0,
    total_earned INTEGER DEFAULT 0,
    gambling_net_profit INTEGER DEFAULT 0,
    trip_count INTEGER DEFAULT 0,
    charter_data TEXT DEFAULT '{}',
    fishing_xp INTEGER DEFAULT 0,
    woodcutting_xp INTEGER DEFAULT 0,
    mining_xp INTEGER DEFAULT 0,
    firemaking_xp INTEGER DEFAULT 0,
    cooking_xp INTEGER DEFAULT 0,
    last_worked INTEGER DEFAULT 0,
    PRIMARY KEY (user_id, guild_id)
)
`).run();

db.prepare(`
CREATE TABLE IF NOT EXISTS inventory (
    user_id TEXT,
    guild_id TEXT,
    item_id TEXT,
    item_name TEXT,
    quantity INTEGER DEFAULT 1,
    PRIMARY KEY (user_id, guild_id, item_id)
)
`).run();

db.prepare(`
CREATE TABLE IF NOT EXISTS shop (
    guild_id TEXT,
    item_id TEXT,
    item_name TEXT,
    price INTEGER,
    description TEXT,
    PRIMARY KEY (guild_id, item_id)
)
`).run();

// --- MIGRATIONS ---
const userTableInfo = db.prepare("PRAGMA table_info(users)").all();
const userColumns = userTableInfo.map(col => col.name);
const userMigrations = [
    { name: 'total_spent', type: 'INTEGER DEFAULT 0' },
    { name: 'total_earned', type: 'INTEGER DEFAULT 0' },
    { name: 'gambling_net_profit', type: 'INTEGER DEFAULT 0' },
    { name: 'trip_count', type: 'INTEGER DEFAULT 0' },
    { name: 'charter_data', type: "TEXT DEFAULT '{}'" },
    { name: 'equipped_id', type: "TEXT DEFAULT NULL" },
    { name: 'equipped_axe_id', type: "TEXT DEFAULT NULL" },
    { name: 'equipped_pickaxe_id', type: "TEXT DEFAULT NULL" },
    { name: 'is_fishing', type: 'INTEGER DEFAULT 0' },
    { name: 'fishing_xp', type: 'INTEGER DEFAULT 0' },
    { name: 'woodcutting_xp', type: 'INTEGER DEFAULT 0' },
    { name: 'mining_xp', type: 'INTEGER DEFAULT 0' },
    { name: 'firemaking_xp', type: 'INTEGER DEFAULT 0' },
    { name: 'cooking_xp', type: 'INTEGER DEFAULT 0' },
    { name: 'last_worked', type: 'INTEGER DEFAULT 0' }
];

userMigrations.forEach(m => {
    if (!userColumns.includes(m.name)) {
        db.prepare(`ALTER TABLE users ADD COLUMN ${m.name} ${m.type}`).run();
        console.log(`🛠️ Migration: Added '${m.name}' column to users table.`);
    }
});

// Automatic clean-up for legacy default empty strings
db.prepare(`UPDATE users SET equipped_axe_id = NULL WHERE equipped_axe_id = '' OR equipped_axe_id = 'none'`).run();
db.prepare(`UPDATE users SET equipped_pickaxe_id = NULL WHERE equipped_pickaxe_id = '' OR equipped_pickaxe_id = 'none'`).run();
db.prepare(`UPDATE users SET equipped_id = NULL WHERE equipped_id = '' OR equipped_id = 'none'`).run();

if (userColumns.includes('xp')) {
    db.prepare(`UPDATE users SET fishing_xp = xp WHERE fishing_xp = 0 AND xp > 0`).run();
}

const invTableInfo = db.prepare("PRAGMA table_info(inventory)").all();
const invColumns = invTableInfo.map(col => col.name);
if (!invColumns.includes('item_id')) {
    db.prepare(`ALTER TABLE inventory ADD COLUMN item_id TEXT`).run();
    db.prepare(`UPDATE inventory SET item_id = item_name WHERE item_id IS NULL`).run();
    console.log(`🛠️ Migration: Added 'item_id' column to inventory table.`);
}

// --- STARTUP RESET ---
const clearAllBusyStatuses = () => {
    const result = db.prepare("UPDATE users SET is_fishing = 0 WHERE is_fishing != 0").run();
    if (result.changes > 0) {
        console.log(`🧹 Reset ${result.changes} active game/activity locks on startup.`);
    }
    return result;
};

clearAllBusyStatuses();

// --- HELPER FUNCTIONS ---
const ensureUser = (userId, guildId) => {
    db.prepare(`
        INSERT INTO users (user_id, guild_id, equipped_id, equipped_axe_id, equipped_pickaxe_id) 
        VALUES (?, ?, NULL, NULL, NULL)
        ON CONFLICT(user_id, guild_id) DO NOTHING
    `).run(userId, guildId);
};

// --- RESET USER DATA FUNCTION ---
const resetUserData = (userId, guildId) => {
    const transaction = db.transaction(() => {
        db.prepare('DELETE FROM inventory WHERE user_id = ? AND guild_id = ?').run(userId, guildId);
        db.prepare(`
            UPDATE users SET 
                balance = 1000,
                equipped_id = NULL,
                equipped_axe_id = NULL,
                equipped_pickaxe_id = NULL,
                fishing_xp = 0,
                woodcutting_xp = 0,
                mining_xp = 0,
                firemaking_xp = 0,
                cooking_xp = 0,
                total_spent = 0,
                total_earned = 0,
                gambling_net_profit = 0,
                trip_count = 0,
                charter_data = '{}',
                last_worked = 0
            WHERE user_id = ? AND guild_id = ?
        `).run(userId, guildId);
    });
    transaction();
};

// --- EMERGENCY WIPE FUNCTION ---
const emergencyResetGuild = (guildId) => {
    const transaction = db.transaction(() => {
        db.prepare('DELETE FROM inventory WHERE guild_id = ?').run(guildId);
        db.prepare(`
            UPDATE users SET 
                balance = 1000,
                equipped_id = NULL,
                equipped_axe_id = NULL,
                equipped_pickaxe_id = NULL,
                fishing_xp = 0,
                woodcutting_xp = 0,
                mining_xp = 0,
                firemaking_xp = 0,
                cooking_xp = 0,
                total_spent = 0,
                total_earned = 0,
                gambling_net_profit = 0,
                trip_count = 0,
                charter_data = '{}',
                last_worked = 0
            WHERE guild_id = ?
        `).run(guildId);
    });
    transaction();
};

// --- WORK COOLDOWN FUNCTIONS ---
const getLastWorked = (userId, guildId) => {
    ensureUser(userId, guildId);
    const row = db.prepare('SELECT last_worked FROM users WHERE user_id = ? AND guild_id = ?').get(userId, guildId);
    return row ? (row.last_worked || 0) : 0;
};

const updateLastWorked = (userId, guildId, timestamp) => {
    ensureUser(userId, guildId);
    return db.prepare('UPDATE users SET last_worked = ? WHERE user_id = ? AND guild_id = ?').run(timestamp, userId, guildId);
};

// --- SHOP FUNCTIONS ---
const addShopItem = (guildId, itemId, itemName, price, description) => {
    return db.prepare(`
        INSERT INTO shop (guild_id, item_id, item_name, price, description)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(guild_id, item_id) DO UPDATE SET
            item_name = excluded.item_name,
            price = excluded.price,
            description = excluded.description
    `).run(guildId, itemId, itemName, price, description);
};

const removeShopItem = (guildId, itemId) => {
    return db.prepare('DELETE FROM shop WHERE guild_id = ? AND item_id = ?').run(guildId, itemId);
};

const getShopItems = (guildId) => {
    return db.prepare('SELECT item_id, item_name, price, description FROM shop WHERE guild_id = ?').all(guildId);
};

// --- ACTIVITY LOCK FUNCTIONS ---
const setFishingStatus = (userId, guildId, status) => {
    return db.prepare(`UPDATE users SET is_fishing = ? WHERE user_id = ? AND guild_id = ?`).run(status ? 1 : 0, userId, guildId);
};

const setBusyStatus = (userId, guildId, status) => {
    return setFishingStatus(userId, guildId, status);
};

const isUserBusy = (userId, guildId) => {
    const row = db.prepare('SELECT is_fishing FROM users WHERE user_id = ? AND guild_id = ?').get(userId, guildId);
    return row ? row.is_fishing === 1 : false;
};

// --- EQUIPMENT FUNCTIONS ---
const setEquipped = (userId, guildId, itemId) => {
    return db.prepare(`UPDATE users SET equipped_id = ? WHERE user_id = ? AND guild_id = ?`).run(itemId, userId, guildId);
};

const getEquipped = (userId, guildId) => {
    const row = db.prepare('SELECT equipped_id FROM users WHERE user_id = ? AND guild_id = ?').get(userId, guildId);
    return (row && row.equipped_id && row.equipped_id !== 'none') ? row.equipped_id : null;
};

const setEquippedAxe = (userId, guildId, axeId) => {
    return db.prepare(`UPDATE users SET equipped_axe_id = ? WHERE user_id = ? AND guild_id = ?`).run(axeId, userId, guildId);
};

const getEquippedAxe = (userId, guildId) => {
    const row = db.prepare('SELECT equipped_axe_id FROM users WHERE user_id = ? AND guild_id = ?').get(userId, guildId);
    return (row && row.equipped_axe_id && row.equipped_axe_id !== 'none') ? row.equipped_axe_id : null;
};

const setEquippedPickaxe = (userId, guildId, pickaxeId) => {
    return db.prepare(`UPDATE users SET equipped_pickaxe_id = ? WHERE user_id = ? AND guild_id = ?`).run(pickaxeId, userId, guildId);
};

const getEquippedPickaxe = (userId, guildId) => {
    const row = db.prepare('SELECT equipped_pickaxe_id FROM users WHERE user_id = ? AND guild_id = ?').get(userId, guildId);
    return (row && row.equipped_pickaxe_id && row.equipped_pickaxe_id !== 'none') ? row.equipped_pickaxe_id : null;
};

// --- BALANCE FUNCTIONS ---
const getBalance = (userId, guildId) => {
    const row = db.prepare('SELECT balance FROM users WHERE user_id = ? AND guild_id = ?').get(userId, guildId);
    return row ? row.balance : 1000;
};

const addBalance = (userId, guildId, amount) => {
    return db.prepare('UPDATE users SET balance = balance + ? WHERE user_id = ? AND guild_id = ?').run(amount, userId, guildId);
};

const subtractBalance = (userId, guildId, amount) => {
    return db.prepare('UPDATE users SET balance = balance - ? WHERE user_id = ? AND guild_id = ?').run(amount, userId, guildId);
};

const payUser = (senderId, targetId, guildId, amount) => {
    const transaction = db.transaction(() => {
        const senderBalance = getBalance(senderId, guildId);
        if (senderBalance < amount) throw new Error('Insufficient funds');
        db.prepare('UPDATE users SET balance = balance - ? WHERE user_id = ? AND guild_id = ?').run(amount, senderId, guildId);
        db.prepare('UPDATE users SET balance = balance + ? WHERE user_id = ? AND guild_id = ?').run(amount, targetId, guildId);
    });
    try {
        transaction();
        return { success: true };
    } catch (e) {
        return { success: false, error: e.message };
    }
};

// --- STATS & LOCATION ---
const getStats = (userId, guildId) => {
    return db.prepare('SELECT balance, total_spent, total_earned, gambling_net_profit, trip_count, charter_data, equipped_id, equipped_axe_id, equipped_pickaxe_id, location FROM users WHERE user_id = ? AND guild_id = ?')
        .get(userId, guildId);
};

const setLocation = (userId, guildId, location) => {
    return db.prepare('UPDATE users SET location = ? WHERE user_id = ? AND guild_id = ?').run(location, userId, guildId);
};

const getLocation = (userId, guildId) => {
    const row = db.prepare('SELECT location FROM users WHERE user_id = ? AND guild_id = ?').get(userId, guildId);
    return row ? row.location : 'lake';
};

const recordExpenditure = (userId, guildId, amount, location) => {
    db.prepare(`UPDATE users SET total_spent = total_spent + ?, trip_count = trip_count + 1 WHERE user_id = ? AND guild_id = ?`).run(amount, userId, guildId);
    const row = db.prepare('SELECT charter_data FROM users WHERE user_id = ? AND guild_id = ?').get(userId, guildId);
    let data = {};
    try { data = JSON.parse(row.charter_data || '{}'); } catch (e) { data = {}; }
    data[location] = (data[location] || 0) + 1;
    db.prepare('UPDATE users SET charter_data = ? WHERE user_id = ? AND guild_id = ?').run(JSON.stringify(data), userId, guildId);
};

const trackGamblingStats = (userId, guildId, amount) => {
    return db.prepare(`UPDATE users SET gambling_net_profit = gambling_net_profit + ? WHERE user_id = ? AND guild_id = ?`).run(amount, userId, guildId);
};

// --- INVENTORY FUNCTIONS ---
const saveCatch = (userId, guildId, item, quantity = 1) => {
    const itemId = item.id || item;
    const itemName = item.name || item;
    return db.prepare(`
        INSERT INTO inventory (user_id, guild_id, item_id, item_name, quantity) 
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(user_id, guild_id, item_id) 
        DO UPDATE SET quantity = quantity + excluded.quantity
    `).run(userId, guildId, itemId, itemName, quantity);
};

const addItemToInventory = (userId, guildId, item, quantity = 1) => {
    return saveCatch(userId, guildId, item, quantity);
};

const getInventory = (userId, guildId) => {
    return db.prepare('SELECT item_id, item_name, quantity FROM inventory WHERE user_id = ? AND guild_id = ?').all(userId, guildId);
};

const sellItemById = (userId, guildId, itemName, quantity, totalValue) => {
    const transaction = db.transaction(() => {
        const res = db.prepare(`UPDATE inventory SET quantity = quantity - ? WHERE user_id = ? AND guild_id = ? AND item_name = ? AND quantity >= ?`).run(quantity, userId, guildId, itemName, quantity);
        if (res.changes === 0) throw new Error('Insufficient items');
        db.prepare(`DELETE FROM inventory WHERE user_id = ? AND guild_id = ? AND item_name = ? AND quantity <= 0`).run(userId, guildId, itemName);
        db.prepare(`UPDATE users SET balance = balance + ?, total_earned = total_earned + ? WHERE user_id = ? AND guild_id = ?`).run(totalValue, totalValue, userId, guildId);
    });
    try {
        transaction();
        return { success: true };
    } catch (e) {
        return { success: false, error: e.message };
    }
};

const sellSpecificItems = (userId, guildId, itemNames, totalValue) => {
    const transaction = db.transaction(() => {
        db.prepare(`UPDATE users SET balance = balance + ?, total_earned = total_earned + ? WHERE user_id = ? AND guild_id = ?`).run(totalValue, totalValue, userId, guildId);
        const deleteStmt = db.prepare('DELETE FROM inventory WHERE user_id = ? AND guild_id = ? AND item_name = ?');
        for (const name of itemNames) { deleteStmt.run(userId, guildId, name); }
    });
    transaction();
};

const transferItem = (senderId, targetId, guildId, itemName, amount) => {
    const transaction = db.transaction(() => {
        const res = db.prepare('UPDATE inventory SET quantity = quantity - ? WHERE user_id = ? AND guild_id = ? AND item_name = ? AND quantity >= ?').run(amount, senderId, guildId, itemName, amount);
        if (res.changes === 0) throw new Error('Insufficient items');
        db.prepare('DELETE FROM inventory WHERE user_id = ? AND guild_id = ? AND item_name = ? AND quantity <= 0').run(senderId, guildId, itemName);
        db.prepare(`INSERT INTO inventory (user_id, guild_id, item_id, item_name, quantity) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id, guild_id, item_id) DO UPDATE SET quantity = quantity + excluded.quantity`).run(targetId, guildId, itemName, itemName, amount);
    });
    try { transaction(); return true; } catch (e) { return false; }
};

const consumeItemByName = (userId, guildId, itemName, amount = 1) => {
    const transaction = db.transaction(() => {
        const res = db.prepare(`
            UPDATE inventory 
            SET quantity = quantity - ? 
            WHERE user_id = ? AND guild_id = ? AND item_name = ? AND quantity >= ?
        `).run(amount, userId, guildId, itemName, amount);
        if (res.changes === 0) throw new Error('Item not found or insufficient quantity');
        db.prepare(`DELETE FROM inventory WHERE user_id = ? AND guild_id = ? AND item_name = ? AND quantity <= 0`).run(userId, guildId, itemName);
    });
    try {
        transaction();
        return { success: true };
    } catch (e) {
        return { success: false, error: e.message };
    }
};

// --- SKILLS & XP FUNCTIONS ---
const validSkills = ['fishing', 'woodcutting', 'mining', 'firemaking', 'cooking'];

const addSkillXP = (userId, guildId, skill, amount) => {
    const normalizedSkill = skill ? skill.toLowerCase() : '';
    if (!validSkills.includes(normalizedSkill)) throw new Error(`Invalid skill: ${skill}`);
    ensureUser(userId, guildId);
    return db.prepare(`UPDATE users SET ${normalizedSkill}_xp = ${normalizedSkill}_xp + ? WHERE user_id = ? AND guild_id = ?`).run(amount, userId, guildId);
};

const getSkillXP = (userId, guildId, skill) => {
    const normalizedSkill = skill ? skill.toLowerCase() : '';
    if (!validSkills.includes(normalizedSkill)) return 0;
    ensureUser(userId, guildId);
    const row = db.prepare(`SELECT ${normalizedSkill}_xp FROM users WHERE user_id = ? AND guild_id = ?`).get(userId, guildId);
    return row ? (row[`${normalizedSkill}_xp`] || 0) : 0;
};

const getSkills = (userId, guildId) => {
    ensureUser(userId, guildId);
    return db.prepare('SELECT fishing_xp, woodcutting_xp, mining_xp, firemaking_xp, cooking_xp FROM users WHERE user_id = ? AND guild_id = ?').get(userId, guildId);
};

// Backward-compatibility alias
const addXP = (userId, guildId, amount) => addSkillXP(userId, guildId, 'fishing', amount);

// --- LEADERBOARD FUNCTION ---
const getLeaderboard = (guildId, type = 'balance', limit = 10) => {
    const columnMap = {
        balance: 'balance',
        total_earned: 'total_earned',
        fishing: 'fishing_xp',
        woodcutting: 'woodcutting_xp',
        mining: 'mining_xp',
        firemaking: 'firemaking_xp',
        cooking: 'cooking_xp'
    };

    const targetColumn = columnMap[type] || 'balance';

    return db.prepare(`
        SELECT user_id, ${targetColumn} AS score 
        FROM users 
        WHERE guild_id = ? AND ${targetColumn} > 0 
        ORDER BY ${targetColumn} DESC 
        LIMIT ?
    `).all(guildId, limit);
};

// --- EXPORTS ---
module.exports = {
    ensureUser,
    resetUserData,
    emergencyResetGuild,
    getLastWorked,
    updateLastWorked,
    addShopItem,
    getShopItems,
    getBalance,
    getStats,
    addBalance,
    subtractBalance,
    payUser,
    setLocation,
    getLocation,
    getEquipped,
    setEquipped,
    getEquippedAxe,
    setEquippedAxe,
    getEquippedPickaxe,
    setEquippedPickaxe,
    isUserBusy,
    setBusyStatus,
    setFishingStatus,
    clearAllBusyStatuses,
    recordExpenditure,
    trackGamblingStats,
    saveCatch,
    addItemToInventory,
    getInventory,
    sellItemById,
    sellSpecificItems,
    transferItem,
    consumeItemByName,
    addSkillXP,
    getSkillXP,
    getSkills,
    addXP,
    getLeaderboard
};