// src/database.js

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
    equipped_id TEXT DEFAULT 'flimsy_rod',
    is_fishing INTEGER DEFAULT 0,
    total_spent INTEGER DEFAULT 0,
    total_earned INTEGER DEFAULT 0,
    gambling_net_profit INTEGER DEFAULT 0,
    trip_count INTEGER DEFAULT 0,
    charter_data TEXT DEFAULT '{}',
    xp INTEGER DEFAULT 0, -- Add this line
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
// --- MIGRATIONS ---
const userTableInfo = db.prepare("PRAGMA table_info(users)").all();
const userColumns = userTableInfo.map(col => col.name);
const userMigrations = [
    { name: 'total_spent', type: 'INTEGER DEFAULT 0' },
    { name: 'total_earned', type: 'INTEGER DEFAULT 0' },
    { name: 'gambling_net_profit', type: 'INTEGER DEFAULT 0' },
    { name: 'trip_count', type: 'INTEGER DEFAULT 0' },
    { name: 'charter_data', type: "TEXT DEFAULT '{}'" },
    { name: 'equipped_id', type: "TEXT DEFAULT 'flimsy_rod'" },
    { name: 'is_fishing', type: 'INTEGER DEFAULT 0' }
];
userMigrations.forEach(m => {
    if (!userColumns.includes(m.name)) {
        db.prepare(`ALTER TABLE users ADD COLUMN ${m.name} ${m.type}`).run();
        console.log(`🛠️ Migration: Added '${m.name}' column to users table.`);
    }
});

const invTableInfo = db.prepare("PRAGMA table_info(inventory)").all();
const invColumns = invTableInfo.map(col => col.name);
if (!invColumns.includes('item_id')) {
    db.prepare(`ALTER TABLE inventory ADD COLUMN item_id TEXT`).run();
    db.prepare(`UPDATE inventory SET item_id = item_name WHERE item_id IS NULL`).run();
    console.log(`🛠️ Migration: Added 'item_id' column to inventory table.`);
}

// --- FORCED DATA CLEANUP ---
db.prepare("UPDATE users SET equipped_id = 'flimsy_rod' WHERE equipped_id = 'none' OR equipped_id = 'basic_rod' OR equipped_id IS NULL").run();

// --- HELPER FUNCTIONS ---
const ensureUser = (userId, guildId) => {
    db.prepare(`INSERT OR IGNORE INTO users (user_id, guild_id) VALUES (?, ?)`).run(userId, guildId);
};

// --- ACTIVITY LOCK FUNCTIONS ---
const setFishingStatus = (userId, guildId, status) => {
    return db.prepare(`UPDATE users SET is_fishing = ? WHERE user_id = ? AND guild_id = ?`).run(status, userId, guildId);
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
    return (row && row.equipped_id && row.equipped_id !== 'none') ? row.equipped_id : 'flimsy_rod';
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
    return db.prepare('SELECT balance, total_spent, total_earned, gambling_net_profit, trip_count, charter_data, equipped_id FROM users WHERE user_id = ? AND guild_id = ?')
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
const saveCatch = (userId, guildId, item) => {
    const itemId = item.id || item;
    const itemName = item.name || item;
    return db.prepare(`
        INSERT INTO inventory (user_id, guild_id, item_id, item_name, quantity) 
        VALUES (?, ?, ?, ?, 1)
        ON CONFLICT(user_id, guild_id, item_id) 
        DO UPDATE SET quantity = quantity + 1
    `).run(userId, guildId, itemId, itemName);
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

// --- XP FUNCTIONS ---
const addXP = (userId, guildId, amount) => {
    return db.prepare(`UPDATE users SET xp = xp + ? WHERE user_id = ? AND guild_id = ?`).run(amount, userId, guildId);
};

// --- EXPORTS ---
module.exports = {
    ensureUser,
    getBalance,
    getStats,
    addBalance,
    subtractBalance,
    payUser,
    setLocation,
    getLocation,
    getEquipped,
    setEquipped,
    isUserBusy,
    setFishingStatus,
    recordExpenditure,
    trackGamblingStats,
    saveCatch,
    getInventory,
    sellItemById,
    sellSpecificItems,
    transferItem,
    consumeItemByName,
    addXP // Export the new function
};