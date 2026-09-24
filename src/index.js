const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const { Client, Collection, GatewayIntentBits } = require('discord.js');
const fs = require('node:fs');
const { deployCommands } = require('./deploy.js');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMessageReactions,
        GatewayIntentBits.DirectMessages
    ],
});

// Load Database
let db;
try {
    db = require('./database.js');
    client.db = db;
} catch (err) {
    console.error("Warning: database.js not found or has errors.");
}

// Load Master Item Registry
try {
    const itemsModule = require('./items/registry.js');
    client.items = itemsModule;
    const itemCount = itemsModule.allItems ? itemsModule.allItems.length : Object.keys(itemsModule.itemsRegistry || {}).length;
    console.log(`📦 Loaded ${itemCount} items into registry.`);
} catch (err) {
    console.error("Warning: Could not load items registry:", err.message);
}

client.commands = new Collection();

async function init() {
    // 1. Startup Cleanup: Reset all busy/game statuses in DB
    if (db && typeof db.clearAllBusyStatuses === 'function') {
        try {
            db.clearAllBusyStatuses();
            console.log('🧹 Cleared all active user busy states from database on startup.');
        } catch (err) {
            console.error('Failed to clear busy statuses on startup:', err);
        }
    }

    // 2. Auto-deploy commands
    await deployCommands();

    // 3. Command Loader
    const foldersPath = path.join(__dirname, 'commands');
    if (fs.existsSync(foldersPath)) {
        const items = fs.readdirSync(foldersPath);

        for (const item of items) {
            const itemPath = path.join(foldersPath, item);
            const stat = fs.lstatSync(itemPath);

            if (stat.isDirectory()) {
                const commandFiles = fs.readdirSync(itemPath).filter(file => file.endsWith('.js'));
                for (const file of commandFiles) {
                    const filePath = path.join(itemPath, file);
                    const command = require(filePath);
                    if ('data' in command && 'execute' in command) {
                        client.commands.set(command.data.name, command);
                    }
                }
            } else if (item.endsWith('.js')) {
                const command = require(itemPath);
                if ('data' in command && 'execute' in command) {
                    client.commands.set(command.data.name, command);
                }
            }
        }
    }

    // 4. Dynamic Event Loader
    const eventsPath = path.join(__dirname, 'events');
    if (fs.existsSync(eventsPath)) {
        const eventFiles = fs.readdirSync(eventsPath).filter(file => file.endsWith('.js'));
        for (const file of eventFiles) {
            const filePath = path.join(eventsPath, file);
            const event = require(filePath);
            if (event.once) {
                client.once(event.name, (...args) => event.execute(...args));
            } else {
                client.on(event.name, (...args) => event.execute(...args));
            }
        }
    }

    // 5. Login
    client.login(process.env.DISCORD_TOKEN);
}

// --- GRACEFUL SHUTDOWN HANDLERS ---
function shutdownGracefully(signal) {
    console.log(`\n🛑 Received ${signal}. Shutting down and clearing active sessions...`);
    
    if (db && typeof db.clearAllBusyStatuses === 'function') {
        try {
            db.clearAllBusyStatuses();
            console.log('✅ Cleared all active user busy flags.');
        } catch (err) {
            console.error('Error clearing busy flags during shutdown:', err);
        }
    }

    if (client) {
        client.destroy();
    }
    process.exit(0);
}

process.on('SIGINT', () => shutdownGracefully('SIGINT (Ctrl+C)'));
process.on('SIGTERM', () => shutdownGracefully('SIGTERM'));

init();