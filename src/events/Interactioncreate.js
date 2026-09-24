const { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const db = require('../database.js'); 
const { runFishingLoop } = require('../fishingLogic.js');

// TRACK COOLDOWNS IN MEMORY (For free /fish only)
const fishCooldowns = new Map();

// Periodic sweep to delete expired cooldowns and prevent memory leaks
setInterval(() => {
    const now = Date.now();
    for (const [userId, timestamp] of fishCooldowns.entries()) {
        if (now - timestamp > 30000) { // Clean up entries older than 30 seconds
            fishCooldowns.delete(userId);
        }
    }
}, 60000);

module.exports = {
    name: 'interactionCreate',
    async execute(interaction) {

        // ==========================================
        // 1. TOWN OF SALEM GAME ROUTER
        // ==========================================
        const customId = interaction.customId || '';

        // Bypass lobby buttons so townofsalem.js message collector handles them
        if (customId.startsWith('tos_lobby_')) {
            return;
        }

        const isToSInteraction = customId.startsWith('tos_') || customId.startsWith('modal_');

        if (isToSInteraction) {
            const activeGames = interaction.client.activeGames;
            let game = activeGames?.get(interaction.channelId);

            // If not found by channel ID (e.g. DM night action), search by player ID
            if (!game || typeof game.handleInteraction !== 'function') {
                if (activeGames) {
                    for (const g of activeGames.values()) {
                        if (g && typeof g.handleInteraction === 'function' && g.players?.has(interaction.user.id)) {
                            game = g;
                            break;
                        }
                    }
                }
            }

            if (game && typeof game.handleInteraction === 'function') {
                try {
                    await game.handleInteraction(interaction);
                } catch (error) {
                    console.error("Town of Salem Interaction Error:", error);
                    try {
                        if (!interaction.replied && !interaction.deferred) {
                            await interaction.reply({ 
                                content: "⚠️ Error processing Town of Salem action.", 
                                flags: MessageFlags.Ephemeral 
                            });
                        }
                    } catch (e) {
                        // Suppress token expiration errors
                    }
                }
            } else {
                try {
                    if (!interaction.replied && !interaction.deferred) {
                        await interaction.reply({ 
                            content: "❌ No active Town of Salem game found for this action.", 
                            flags: MessageFlags.Ephemeral 
                        });
                    }
                } catch (e) {
                    // Suppress token expiration errors
                }
            }
            return; // Exit early to prevent leaking into other button checks
        }

        // ==========================================
        // 2. HANDLE SLASH COMMANDS
        // ==========================================
        if (interaction.isChatInputCommand()) {
            const command = interaction.client.commands.get(interaction.commandName);
            if (!command) return;
            try {
                await command.execute(interaction);
            } catch (error) {
                console.error("Slash Command Error:", error);
                const replyOptions = { 
                    content: '❌ An error occurred while executing this command!', 
                    flags: MessageFlags.Ephemeral 
                };
                try {
                    if (interaction.replied || interaction.deferred) {
                        await interaction.followUp(replyOptions);
                    } else {
                        await interaction.reply(replyOptions);
                    }
                } catch (e) {
                    // Suppress token expiration errors
                }
            }
            return;
        }

        // ==========================================
        // 3. GLOBAL ACTIVITY LOCK (Fishing, Charters, Gambling)
        // ==========================================
        if (interaction.isButton()) {
            const userId = interaction.user.id;
            const guildId = interaction.guildId;

            // Allow 'cashout' to pass, block others if busy
            const gameButtonIds = ['fish_', 'charter_', 'cashout', 'crash_replay_'];
            if (gameButtonIds.some(id => interaction.customId.startsWith(id))) {
                
                if (interaction.customId !== 'cashout' && db.isUserBusy(userId, guildId)) {
                    return interaction.reply({ 
                        content: "⚠️ **You are already busy!** Wait for your current activity to finish.", 
                        flags: MessageFlags.Ephemeral 
                    });
                }
            }
        }

        // ==========================================
        // 4. HANDLE FREE FISHING BUTTONS (/fish)
        // ==========================================
        if (interaction.isButton() && interaction.customId.startsWith('fish_')) {
            const userId = interaction.user.id;
            const guildId = interaction.guildId;
            const location = interaction.customId.replace('fish_', '');
            
            const equippedId = db.getEquipped(userId, guildId);

            const validRods = ['flimsy_rod', 'improved_rod', 'carbon_fiber_rod'];
            if (!validRods.includes(equippedId)) {
                return interaction.reply({ 
                    content: "❌ You don't have a fishing rod equipped!", 
                    flags: MessageFlags.Ephemeral 
                });
            }

            if (location === 'river' && equippedId === 'flimsy_rod') {
                return interaction.reply({ 
                    content: "❌ Your **Flimsy Rod** can't handle the River currents! Upgrade to an **Improved Rod**.", 
                    flags: MessageFlags.Ephemeral 
                });
            }

            if (location === 'ocean' && equippedId !== 'carbon_fiber_rod') {
                return interaction.reply({ 
                    content: "🌊 The Ocean is too rough! You need to equip the **Carbon Fiber Rod** to fish here manually.", 
                    flags: MessageFlags.Ephemeral 
                });
            }

            const now = Date.now();
            const cooldownTime = 10000; 
            const expirationTime = (fishCooldowns.get(userId) || 0) + cooldownTime;

            if (now < expirationTime) {
                const timeLeft = ((expirationTime - now) / 1000).toFixed(1);
                return interaction.reply({ 
                    content: `⏳ Slow down! You can fish again in **${timeLeft}s**.`, 
                    flags: MessageFlags.Ephemeral 
                });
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

        // ==========================================
        // 5. HANDLE CHARTER BUTTONS (/charter)
        // ==========================================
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
                    flags: MessageFlags.Ephemeral 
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

        // ==========================================
        // 6. HANDLE CRASH REPLAY BUTTON
        // ==========================================
        if (interaction.isButton() && interaction.customId.startsWith('crash_replay_')) {
            const parts = interaction.customId.split('_');
            const ownerId = parts[2]; // The userId baked into the ID in crash.js

            // SECURITY CHECK: Only allow the original player to rebet
            if (interaction.user.id !== ownerId) {
                return interaction.reply({ 
                    content: "❌ You cannot rebet for someone else! Use `/crash` to start your own game.", 
                    flags: MessageFlags.Ephemeral 
                });
            }

            const command = interaction.client.commands.get('crash');
            if (command) {
                try {
                    await command.execute(interaction);
                } catch (error) {
                    console.error("Crash Replay Error:", error);
                    try {
                        if (!interaction.replied && !interaction.deferred) {
                            await interaction.reply({ 
                                content: "❌ Failed to replay crash game.", 
                                flags: MessageFlags.Ephemeral 
                            });
                        }
                    } catch (e) {
                        // Suppress token expiration errors
                    }
                }
            }
        }
    },
};