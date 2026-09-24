const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const db = require('../database.js');
const { getLevelFromXp } = require('../utils/leveling.js');
const { runFishingLoop } = require('../fishinglogic.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('fish')
        .setDescription('Cast your line for a fishing trip'),
        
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

        // --- 2. GEAR & LEVEL CHECKS ---
        const equippedId = typeof db.getEquipped === 'function' ? db.getEquipped(userId, guildId) : 'flimsy_rod';
        const currentXp = db.getSkillXP ? db.getSkillXP(userId, guildId, 'fishing') : 0;
        const fishingLevel = getLevelFromXp ? getLevelFromXp(currentXp) : 1;

        const canRiver = ['improved_rod', 'carbon_fiber_rod'].includes(equippedId);
        const canOcean = ['carbon_fiber_rod'].includes(equippedId);
        const isFishingRod = ['flimsy_rod', 'improved_rod', 'carbon_fiber_rod'].includes(equippedId);

        if (!isFishingRod) {
            return interaction.reply({
                content: "❌ **No Fishing Rod Equipped!**\nYou need to equip a Flimsy, Improved, or Carbon Fiber rod to fish.",
                flags: [64]
            });
        }

        // --- 3. LOCATION SELECTION EMBED ---
        const embed = new EmbedBuilder()
            .setTitle('🎣 Choose a Fishing Location')
            .setDescription('Select a location below to begin. Higher-tier rods unlock deeper waters.')
            .addFields(
                { name: '🎒 Rod Equipped', value: `\`${(equippedId || 'flimsy_rod').replace('_', ' ').toUpperCase()}\``, inline: true },
                { name: '🎣 Fishing Skill', value: `Level **${fishingLevel}**`, inline: true }
            )
            .setColor('#3498db');

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('fish_sewer')
                .setLabel('Sewer')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId('fish_lake')
                .setLabel('Lake')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('fish_river')
                .setLabel('River')
                .setStyle(ButtonStyle.Success)
                .setDisabled(!canRiver),
            new ButtonBuilder()
                .setCustomId('fish_ocean')
                .setLabel('Ocean')
                .setStyle(ButtonStyle.Danger)
                .setDisabled(!canOcean)
        );

        await interaction.reply({ embeds: [embed], components: [buttons] });

        // --- 4. BUTTON COLLECTOR & DELEGATION ---
        const collector = interaction.channel.createMessageComponentCollector({
            filter: i => i.user.id === interaction.user.id,
            time: 60000
        });

        collector.on('collect', async i => {
            if (i.customId.startsWith('fish_')) {
                const location = i.customId.split('_')[1];

                // Disable buttons immediately to prevent duplicate triggers
                const disabledButtons = ActionRowBuilder.from(buttons);
                disabledButtons.components.forEach(btn => btn.setDisabled(true));
                await i.update({ components: [disabledButtons] });

                // Run the central fishing engine
                await runFishingLoop(interaction, location, 0, { iterations: 1 });

                collector.stop('completed');
            }
        });

        collector.on('end', (collected, reason) => {
            if (reason === 'time' && collected.size === 0) {
                const expiredButtons = ActionRowBuilder.from(buttons);
                expiredButtons.components.forEach(btn => btn.setDisabled(true));

                interaction.editReply({
                    content: '⏱️ You took too long to select a location.',
                    components: [expiredButtons]
                }).catch(() => {});
            }
        });
    },
};