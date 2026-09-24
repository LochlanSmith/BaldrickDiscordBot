const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require('discord.js');
const db = require('../database.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('resetaccount')
        .setDescription('⚠️ PERMANENTLY reset your progress (balance, inventory, XP, equipped gear)'),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guildId;

        db.ensureUser(userId, guildId);

        // 1. Create interactive warning embed & confirmation buttons
        const embed = new EmbedBuilder()
            .setTitle('⚠️ ACCOUNT RESET WARNING')
            .setDescription(
                'Are you sure you want to **permanently reset** your account?\n\n' +
                '**This will delete:**\n' +
                '• All stored inventory items\n' +
                '• Wallet balance & stats\n' +
                '• All skill levels & XP (Woodcutting, Mining, Fishing, etc.)\n' +
                '• All equipped tools\n\n' +
                '⚡ *This action cannot be undone!*'
            )
            .setColor('#ed4245');

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('confirm_reset')
                .setLabel('Yes, Delete Everything')
                .setStyle(ButtonStyle.Danger),
            new ButtonBuilder()
                .setCustomId('cancel_reset')
                .setLabel('Cancel')
                .setStyle(ButtonStyle.Secondary)
        );

        // Uses withResponse: true to prevent deprecation warning
        const response = await interaction.reply({
            embeds: [embed],
            components: [row],
            flags: [64], // Ephemeral
            withResponse: true
        });

        // Get interaction message instance safely
        const message = response.resource ? response.resource.message : await interaction.fetchReply();

        // 2. Create button listener (times out after 30 seconds)
        const collector = message.createMessageComponentCollector({
            componentType: ComponentType.Button,
            time: 30000
        });

        collector.on('collect', async buttonInteraction => {
            if (buttonInteraction.user.id !== userId) {
                return buttonInteraction.reply({ content: "❌ You cannot interact with someone else's confirmation menu.", flags: [64] });
            }

            if (buttonInteraction.customId === 'confirm_reset') {
                // Safely execute reset using DB helper
                db.resetUserData(userId, guildId);

                const successEmbed = new EmbedBuilder()
                    .setTitle('💥 Account Reset Complete')
                    .setDescription('Your profile, inventory, XP, and wallet balance have been reset to default values.')
                    .setColor('#2ecc71');

                await buttonInteraction.update({ embeds: [successEmbed], components: [] });
            } else {
                const cancelEmbed = new EmbedBuilder()
                    .setTitle('❌ Reset Cancelled')
                    .setDescription('Your account data remains intact.')
                    .setColor('#3498db');

                await buttonInteraction.update({ embeds: [cancelEmbed], components: [] });
            }

            collector.stop();
        });

        collector.on('end', async (collected, reason) => {
            if (reason === 'time') {
                const timeoutEmbed = new EmbedBuilder()
                    .setTitle('⏱️ Reset Timed Out')
                    .setDescription('Confirmation menu timed out. No changes were made.')
                    .setColor('#7f8c8d');

                await interaction.editReply({ embeds: [timeoutEmbed], components: [] }).catch(() => {});
            }
        });
    }
};