const { REST, Routes } = require('discord.js');
const fs = require('node:fs');
const path = require('node:path');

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
            // Check subfolders (e.g., commands/economy/balance.js)
            const commandFiles = fs.readdirSync(itemPath).filter(file => file.endsWith('.js'));
            for (const file of commandFiles) {
                const filePath = path.join(itemPath, file);
                const command = require(filePath);
                if ('data' in command && 'execute' in command) {
                    commands.push(command.data.toJSON());
                }
            }
        } else if (item.endsWith('.js')) {
            // Check direct files (e.g., commands/ping.js)
            const command = require(itemPath);
            if ('data' in command && 'execute' in command) {
                commands.push(command.data.toJSON());
            }
        }
    }

    const rest = new REST().setToken(process.env.DISCORD_TOKEN);

    try {
        console.log(`🚀 Started refreshing ${commands.length} application (/) commands globally.`);

        await rest.put(
            Routes.applicationCommands(process.env.CLIENT_ID),
            { body: commands },
        );

        console.log('✅ Successfully reloaded global application (/) commands.');
    } catch (error) {
        console.error('❌ Deployment Error:', error);
    }
}

// IMPORTANT: Export the function so index.js can use it
module.exports = { deployCommands };