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
try {
    const db = require('./database.js');
    client.db = db;
} catch (err) {
    console.error("Warning: database.js not found or has errors.");
}

client.commands = new Collection();

async function init() {
    // 1. Auto-deploy commands before starting
    await deployCommands();

    // 2. REVISED Command Loader (Supports both files and subfolders)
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
                // It's a direct file (e.g., src/commands/balance.js)
                const command = require(itemPath);
                if ('data' in command && 'execute' in command) {
                    client.commands.set(command.data.name, command);
                }
            }
        }
    }

    // 3. Dynamic Event Loader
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

    // 4. Login
    client.login(process.env.DISCORD_TOKEN);
}

init();