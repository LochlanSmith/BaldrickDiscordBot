const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, '../data.db'));

db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');

db.prepare(`
    CREATE TABLE IF NOT EXISTS users (
        user_id TEXT,
        guild_id TEXT,
        balance INTEGER DEFAULT 1000,
        location TEXT DEFAULT 'lake',
        PRIMARY KEY (user_id, guild_id)
    )
`).run();

db.prepare(`
    CREATE TABLE IF NOT EXISTS inventory (
        user_id TEXT,
        guild_id TEXT,
        item_name TEXT,
        quantity INTEGER DEFAULT 1,
        PRIMARY KEY (user_id, guild_id, item_name)
    )
`).run();

console.log("🚀 Better-SQLite3 Database Ready!");

module.exports = {
    ensureUser: (userId, guildId) => {
        db.prepare(`INSERT OR IGNORE INTO users (user_id, guild_id) VALUES (?, ?)`).run(userId, guildId);
    },

    getBalance: (userId, guildId) => {
        const row = db.prepare('SELECT balance FROM users WHERE user_id = ? AND guild_id = ?').get(userId, guildId);
        return row ? row.balance : 1000;
    },

    addBalance: (userId, guildId, amount) => {
        return db.prepare('UPDATE users SET balance = balance + ? WHERE user_id = ? AND guild_id = ?').run(amount, userId, guildId);
    },

    subtractBalance: (userId, guildId, amount) => {
        return db.prepare('UPDATE users SET balance = balance - ? WHERE user_id = ? AND guild_id = ?').run(amount, userId, guildId);
    },

    setLocation: (userId, guildId, location) => {
        return db.prepare('UPDATE users SET location = ? WHERE user_id = ? AND guild_id = ?').run(location, userId, guildId);
    },

    getLocation: (userId, guildId) => {
        const row = db.prepare('SELECT location FROM users WHERE user_id = ? AND guild_id = ?').get(userId, guildId);
        return row ? row.location : 'lake';
    },

    saveCatch: (userId, guildId, itemName) => {
        return db.prepare(`
            INSERT INTO inventory (user_id, guild_id, item_name, quantity) 
            VALUES (?, ?, ?, 1)
            ON CONFLICT(user_id, guild_id, item_name) 
            DO UPDATE SET quantity = quantity + 1
        `).run(userId, guildId, itemName);
    },

    getInventory: (userId, guildId) => {
        return db.prepare('SELECT item_name, quantity FROM inventory WHERE user_id = ? AND guild_id = ?').all(userId, guildId);
    },

    sellAllItems: (userId, guildId, totalValue) => {
        const transaction = db.transaction(() => {
            db.prepare('UPDATE users SET balance = balance + ? WHERE user_id = ? AND guild_id = ?').run(totalValue, userId, guildId);
            db.prepare('DELETE FROM inventory WHERE user_id = ? AND guild_id = ?').run(userId, guildId);
        });
        transaction();
    },

    payUser: (senderId, targetId, guildId, amount) => {
        const transaction = db.transaction(() => {
            const sender = db.prepare('SELECT balance FROM users WHERE user_id = ? AND guild_id = ?').get(senderId, guildId);
            if (!sender || sender.balance < amount) throw new Error('Insufficient funds');

            db.prepare('UPDATE users SET balance = balance - ? WHERE user_id = ? AND guild_id = ?').run(amount, senderId, guildId);
            db.prepare(`
                INSERT INTO users (user_id, guild_id, balance) VALUES (?, ?, ?)
                ON CONFLICT(user_id, guild_id) DO UPDATE SET balance = balance + excluded.balance
            `).run(targetId, guildId, amount);
        });

        try {
            transaction();
            return { success: true };
        } catch (err) {
            return { success: false, error: err.message };
        }
    },

    transferItem: (senderId, targetId, guildId, itemName, amount) => {
        const transaction = db.transaction(() => {
            const res = db.prepare('UPDATE inventory SET quantity = quantity - ? WHERE user_id = ? AND guild_id = ? AND item_name = ? AND quantity >= ?')
                .run(amount, senderId, guildId, itemName, amount);
            
            if (res.changes === 0) throw new Error('Insufficient items');

            db.prepare('DELETE FROM inventory WHERE user_id = ? AND guild_id = ? AND item_name = ? AND quantity <= 0')
                .run(senderId, guildId, itemName);

            db.prepare(`
                INSERT INTO inventory (user_id, guild_id, item_name, quantity) 
                VALUES (?, ?, ?, ?) 
                ON CONFLICT(user_id, guild_id, item_name) DO UPDATE SET quantity = quantity + excluded.quantity
            `).run(targetId, guildId, itemName, amount);
        });

        try {
            transaction();
            return true;
        } catch (e) {
            return false;
        }
    }
};