const { REST, Routes } = require('discord.js');
const fs = require('node:fs');
const path = require('node:path');

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

/**
 * Automatically registers all commands in src/commands (and its subfolders) with Discord.
 */
async function deployCommands() {
    const commands = [];
    const foldersPath = path.join(__dirname, 'commands');

    if (!fs.existsSync(foldersPath)) {
        console.error("❌ The 'commands' folder was not found.");
        return;
    }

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
                    commands.push(command.data.toJSON());
                }
            }
        } else if (item.endsWith('.js')) {
            const command = require(itemPath);
            if ('data' in command && 'execute' in command) {
                commands.push(command.data.toJSON());
            }
        }
    }

    const token = process.env.DISCORD_TOKEN;
    const clientId = process.env.CLIENT_ID;
    const guildId = process.env.GUILD_ID;

    if (!token || !clientId) {
        console.error("❌ DISCORD_TOKEN or CLIENT_ID is missing from .env!");
        return;
    }

    const rest = new REST({ version: '10' }).setToken(token);

    try {
        if (guildId) {
            console.log(`🧹 Clearing old global commands to prevent duplicates...`);
            await rest.put(
                Routes.applicationCommands(clientId),
                { body: [] },
            );

            console.log(`🚀 Registering ${commands.length} guild (/) commands for server: ${guildId}`);
            await rest.put(
                Routes.applicationGuildCommands(clientId, guildId),
                { body: commands },
            );
            console.log(`✅ Successfully reloaded ${commands.length} guild application (/) commands.`);
        } else {
            console.log(`⚠️ GUILD_ID is not set in .env. Refreshing ${commands.length} global (/) commands...`);
            await rest.put(
                Routes.applicationCommands(clientId),
                { body: commands },
            );
            console.log(`✅ Successfully reloaded ${commands.length} global application (/) commands.`);
        }
    } catch (error) {
        console.error('❌ Error deploying commands:', error);
    }
}

module.exports = { deployCommands };