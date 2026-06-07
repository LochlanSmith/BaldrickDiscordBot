const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const db = require('../database.js'); 
const { runFishingLoop } = require('../fishingLogic.js');

// TRACK COOLDOWNS IN MEMORY (For free /fish only)
const fishCooldowns = new Map();

module.exports = {
    name: 'interactionCreate',
    async execute(interaction) {
        // 1. Handle Slash Commands
        if (interaction.isChatInputCommand()) {
            const command = interaction.client.commands.get(interaction.commandName);
            if (!command) return;
            try {
                await command.execute(interaction);
            } catch (error) {
                console.error(error);
                await interaction.reply({ content: 'Error!', flags: [64] });
            }
        }

        // 2. Global Activity Lock (Fishing, Charters, and Gambling)
        if (interaction.isButton()) {
            const userId = interaction.user.id;
            const guildId = interaction.guildId;

            // Allow 'cashout' to pass, block others if busy
            const gameButtonIds = ['fish_', 'charter_', 'cashout', 'crash_replay_'];
            if (gameButtonIds.some(id => interaction.customId.startsWith(id))) {
                
                if (interaction.customId !== 'cashout' && db.isUserBusy(userId, guildId)) {
                    return interaction.reply({ 
                        content: "⚠️ **You are already busy!** Wait for your current activity to finish.", 
                        flags: [64] 
                    });
                }
            }
        }

        // --- HANDLE FREE FISHING BUTTONS (/fish) ---
        if (interaction.isButton() && interaction.customId.startsWith('fish_')) {
            const userId = interaction.user.id;
            const guildId = interaction.guildId;
            const location = interaction.customId.replace('fish_', '');
            
            const equippedId = db.getEquipped(userId, guildId);

            const validRods = ['flimsy_rod', 'improved_rod', 'carbon_fiber_rod'];
            if (!validRods.includes(equippedId)) {
                return interaction.reply({ content: "❌ You don't have a fishing rod equipped!", flags: [64] });
            }

            if (location === 'river' && equippedId === 'flimsy_rod') {
                return interaction.reply({ content: "❌ Your **Flimsy Rod** can't handle the River currents! Upgrade to an **Improved Rod**.", flags: [64] });
            }

            if (location === 'ocean' && equippedId !== 'carbon_fiber_rod') {
                return interaction.reply({ content: "🌊 The Ocean is too rough! You need to equip the **Carbon Fiber Rod** to fish here manually.", flags: [64] });
            }

            const now = Date.now();
            const cooldownTime = 10000; 
            const expirationTime = (fishCooldowns.get(userId) || 0) + cooldownTime;

            if (now < expirationTime) {
                const timeLeft = ((expirationTime - now) / 1000).toFixed(1);
                return interaction.reply({ content: `⏳ Slow down! You can fish again in **${timeLeft}s**.`, flags: [64] });
            }

            fishCooldowns.set(userId, now);
            const rodDisplayName = equippedId.replace(/_/g, ' ');

            await interaction.update({ 
                content: `🎣 Casting into the **${location.toUpperCase()}** with your **${rodDisplayName}**...`, 
                embeds: [], 
                components: [] 
            });

            const results = await runFishingLoop(interaction, location, 0, { iterations: 1 });

            if (results && results.catches && results.catches.length > 0) {
                const fish = results.catches[0];
                
                await interaction.editReply({
                    content: `**Fishing: ${location.toUpperCase()}**\n` +
                             `✨ **BITE!** You caught a **${fish.name}**! ${fish.emoji || ''}\n` +
                             `**Rarity:** ${fish.rarity}\n` +
                             `**Value:** $${fish.value.toLocaleString()}\n\n` +
                             `**Total Value:** $${fish.value.toLocaleString()}\n` +
                             `**Net Profit:** +$${fish.value.toLocaleString()}`,
                    embeds: []
                });
            }
        }

        // --- HANDLE CHARTER BUTTONS (/charter) ---
        if (interaction.isButton() && interaction.customId.startsWith('charter_')) {
            const location = interaction.customId.replace('charter_', ''); 
            const userId = interaction.user.id;
            const guildId = interaction.guildId;
            
            const prices = { 
                lake: 600, river: 1000, ocean: 3000, deep_sea: 10000, sewer: 100
            };
            
            const cost = prices[location] ?? 0;

            db.ensureUser(userId, guildId);
            const balance = db.getBalance(userId, guildId) ?? 0;

            if (balance < cost) {
                return interaction.reply({ 
                    content: `❌ You need $${(cost).toLocaleString()} for the ${location.replace(/_/g, ' ')} charter.`, 
                    flags: [64] 
                });
            }

            db.subtractBalance(userId, guildId, cost);
            db.setLocation(userId, guildId, location);

            await interaction.update({
                content: `🚢 **Charter Confirmed!** Destination: **${location.toUpperCase()}**. The crew provides the gear!`,
                embeds: [],
                components: []
            });

            const results = await runFishingLoop(interaction, location, cost);
            await interaction.followUp(results);
        }

        // --- HANDLE CRASH REPLAY BUTTON ---
        if (interaction.isButton() && interaction.customId.startsWith('crash_replay_')) {
            const parts = interaction.customId.split('_');
            const ownerId = parts[2]; // The userId we baked into the ID in crash.js

            // SECURITY CHECK: Only allow the original player to rebet
            if (interaction.user.id !== ownerId) {
                return interaction.reply({ 
                    content: "❌ You cannot rebet for someone else! Use `/crash` to start your own game.", 
                    flags: [64] 
                });
            }

            const command = interaction.client.commands.get('crash');
            if (command) {
                try {
                    await command.execute(interaction);
                } catch (error) {
                    console.error("Crash Replay Error:", error);
                }
            }
        }
    },
};