const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const db = require('../database.js');
const { getLevelFromXp } = require('../utils/leveling.js');
const { runGatheringLoop } = require('../gatheringEngine.js');
const gatheringData = require('../gatheringNodes.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('forage')
        .setDescription('Search the wilderness for wild herbs, berries, and fungi'),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guildId;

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

        // --- 2. SKILL LEVEL CHECK ---
        const currentXp = db.getSkillXP ? db.getSkillXP(userId, guildId, 'foraging') : 0;
        const foragingLevel = getLevelFromXp ? getLevelFromXp(currentXp) : 1;

        const foragingConfig = gatheringData.foraging;
        if (!foragingConfig) {
            return interaction.reply({
                content: '❌ **Foraging configuration missing from gathering registry.**',
                flags: [64]
            });
        }

        // --- 3. DYNAMIC BUTTON & NODE BUILDER ---
        const embed = new EmbedBuilder()
            .setTitle('🧺 Wild Foraging')
            .setDescription('Select what you want to forage for. Higher level targets yield better materials.')
            .addFields(
                { name: '🧺 Foraging Level', value: `Level **${foragingLevel}**`, inline: true }
            )
            .setColor('#e67e22');

        const buttonRow = new ActionRowBuilder();

        // Build buttons dynamically based on configured nodes in gatheringNodes.js
        for (const [nodeKey, node] of Object.entries(foragingConfig.nodes)) {
            const isLocked = foragingLevel < node.levelReq;
            
            buttonRow.addComponents(
                new ButtonBuilder()
                    .setCustomId(`forage_${nodeKey}`)
                    .setLabel(`${node.name} (Lvl ${node.levelReq})`)
                    .setEmoji(node.emoji || '🌿')
                    .setStyle(isLocked ? ButtonStyle.Secondary : ButtonStyle.Success)
                    .setDisabled(isLocked)
            );
        }

        await interaction.reply({ embeds: [embed], components: [buttonRow] });

        // --- 4. BUTTON COLLECTOR & GATHERING HANDOFF ---
        const collector = interaction.channel.createMessageComponentCollector({
            filter: i => i.user.id === interaction.user.id,
            time: 60000
        });

        collector.on('collect', async i => {
            if (i.customId.startsWith('forage_')) {
                const nodeKey = i.customId.replace('forage_', '');

                // Disable buttons immediately
                const disabledRow = ActionRowBuilder.from(buttonRow);
                disabledRow.components.forEach(btn => btn.setDisabled(true));
                await i.update({ components: [disabledRow] });

                // Run central gathering engine for 5 cycles
                await runGatheringLoop(interaction, 'foraging', nodeKey, 5);

                collector.stop('completed');
            }
        });

        collector.on('end', (collected, reason) => {
            if (reason === 'time' && collected.size === 0) {
                const expiredRow = ActionRowBuilder.from(buttonRow);
                expiredRow.components.forEach(btn => btn.setDisabled(true));

                interaction.editReply({
                    content: '⏱️ You took too long to select a foraging target.',
                    components: [expiredRow]
                }).catch(() => {});
            }
        });
    }
};