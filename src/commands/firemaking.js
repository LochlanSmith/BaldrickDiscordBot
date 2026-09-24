const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder } = require('discord.js');
const db = require('../database.js');
// FIXED: Path now correctly points to src/utils/leveling.js
const { getLevelFromXp, getLevelProgress } = require('../utils/leveling.js');

// Configured logs that can be burned for Firemaking XP
const BURNABLE_LOGS = {
    normal_log: { name: 'Normal Log', levelReq: 1, xp: 25, emoji: '🪵' },
    oak_log: { name: 'Oak Log', levelReq: 15, xp: 60, emoji: '🌳' },
    willow_log: { name: 'Willow Log', levelReq: 30, xp: 90, emoji: '🌿' },
    teak_log: { name: 'Teak Log', levelReq: 50, xp: 150, emoji: '🪻' },
    yew_log: { name: 'Yew Log', levelReq: 60, xp: 225, emoji: '🌲' }
};

module.exports = {
    data: new SlashCommandBuilder()
        .setName('firemaking')
        .setDescription('Light logs from your inventory to gain Firemaking XP')
        .addIntegerOption(option =>
            option
                .setName('amount')
                .setDescription('Number of logs to burn at once (1 - 10)')
                .setMinValue(1)
                .setMaxValue(10)
                .setRequired(false)
        ),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guildId;
        const requestedAmount = interaction.options.getInteger('amount') || 1;

        if (typeof db.ensureUser === 'function') {
            db.ensureUser(userId, guildId);
        }

        // --- 1. ACTIVITY LOCK CHECK ---
        if (typeof db.isUserBusy === 'function' && db.isUserBusy(userId, guildId)) {
            return interaction.reply({
                content: '❌ **You are already busy performing an activity!**',
                flags: [64]
            });
        }

        // --- 2. SKILL LEVEL & INVENTORY CHECK ---
        const currentXp = db.getSkillXP ? db.getSkillXP(userId, guildId, 'firemaking') : 0;
        const fmLevel = getLevelFromXp ? getLevelFromXp(currentXp) : 1;

        const inventory = (db.getInventory ? db.getInventory(userId, guildId) : []) || [];
        const availableLogs = [];

        for (const [logId, config] of Object.entries(BURNABLE_LOGS)) {
            const itemInInv = inventory.find(i => i.item_id === logId);
            if (itemInInv && itemInInv.quantity > 0) {
                availableLogs.push({
                    ...config,
                    id: logId,
                    quantity: itemInInv.quantity,
                    isLocked: fmLevel < config.levelReq
                });
            }
        }

        if (availableLogs.length === 0) {
            return interaction.reply({
                content: '🪵 **No Burnable Logs Found!**\nYou need logs in your inventory (Normal, Oak, Willow, Teak, or Yew) to train Firemaking.',
                flags: [64]
            });
        }

        // --- 3. MENU BUILDER ---
        const embed = new EmbedBuilder()
            .setTitle('🔥 Firemaking')
            .setDescription(`Select a log type to light. **Target quantity:** \`${requestedAmount}\``)
            .addFields(
                { name: '🔥 Firemaking Level', value: `Level **${fmLevel}**`, inline: true }
            )
            .setColor('#e67e22');

        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId('firemaking_select')
            .setPlaceholder('Choose a log type to burn...');

        availableLogs.forEach(log => {
            selectMenu.addOptions(
                new StringSelectMenuOptionBuilder()
                    .setLabel(`${log.name} (Owned: ${log.quantity})`)
                    .setValue(log.id)
                    .setDescription(`Lvl ${log.levelReq} Req | +${log.xp} XP per log`)
                    .setEmoji(log.emoji)
            );
        });

        const row = new ActionRowBuilder().addComponents(selectMenu);
        await interaction.reply({ embeds: [embed], components: [row] });

        // --- 4. COLLECTOR & LOGIC ---
        const collector = interaction.channel.createMessageComponentCollector({
            filter: i => i.user.id === interaction.user.id,
            time: 60000
        });

        collector.on('collect', async i => {
            if (i.customId === 'firemaking_select') {
                const selectedLogId = i.values[0];
                const logConfig = BURNABLE_LOGS[selectedLogId];

                if (!logConfig) return;

                if (fmLevel < logConfig.levelReq) {
                    return i.reply({
                        content: `🔒 You need Firemaking level **${logConfig.levelReq}** to burn **${logConfig.name}**!`,
                        flags: [64]
                    });
                }

                // Check actual owned quantity vs requested amount
                const userLogItem = inventory.find(invItem => invItem.item_id === selectedLogId);
                const actualBurnAmount = Math.min(requestedAmount, userLogItem ? userLogItem.quantity : 0);

                if (actualBurnAmount <= 0) {
                    return i.reply({
                        content: `❌ You no longer have any **${logConfig.name}** to burn!`,
                        flags: [64]
                    });
                }

                // Lock player during action
                if (typeof db.setBusyStatus === 'function') {
                    db.setBusyStatus(userId, guildId, true);
                }

                try {
                    // Remove logs from inventory
                    if (typeof db.removeItemFromInventory === 'function') {
                        db.removeItemFromInventory(userId, guildId, selectedLogId, actualBurnAmount);
                    } else if (typeof db.sellItemById === 'function') {
                        db.sellItemById(userId, guildId, selectedLogId, actualBurnAmount, 0);
                    }

                    // Add total XP
                    const totalXpGained = logConfig.xp * actualBurnAmount;
                    if (db.addSkillXP) {
                        db.addSkillXP(userId, guildId, 'firemaking', totalXpGained);
                    }

                    const newXp = db.getSkillXP ? db.getSkillXP(userId, guildId, 'firemaking') : 0;
                    const progress = getLevelProgress ? getLevelProgress(newXp) : { level: fmLevel, percent: 0 };

                    const resultEmbed = new EmbedBuilder()
                        .setTitle(`🔥 Lit ${actualBurnAmount}x ${logConfig.name}`)
                        .setDescription(`You strike your tinderbox and ignite the logs! They burn down into ash, filling the area with smoke.`)
                        .setColor('#d35400')
                        .addFields(
                            { name: '🪵 Logs Burned', value: `${actualBurnAmount}x ${logConfig.name}`, inline: true },
                            { name: '✨ XP Earned', value: `+${totalXpGained} Firemaking XP`, inline: true }
                        )
                        .setFooter({ text: `${interaction.user.username}'s Firemaking Lvl ${progress.level} (${progress.percent}% to Lvl ${progress.level + 1})` });

                    await i.update({ embeds: [resultEmbed], components: [] });
                    collector.stop('completed');
                } finally {
                    // Always unlock player, even on failure
                    if (typeof db.setBusyStatus === 'function') {
                        db.setBusyStatus(userId, guildId, false);
                    }
                }
            }
        });

        collector.on('end', (collected, reason) => {
            if (reason === 'time' && collected.size === 0) {
                interaction.editReply({
                    content: '⏱️ Firemaking selection timed out.',
                    components: []
                }).catch(() => {});
            }
        });
    }
};