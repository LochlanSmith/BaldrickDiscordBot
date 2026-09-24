const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const db = require('../database.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('emergencyadminreset')
        .setDescription('⚠️ DANGER: Wipes all server economic balances, inventories, and skill XP')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addStringOption(option =>
            option.setName('confirm')
                .setDescription('Type "CONFIRM RESET" to execute server wipe')
                .setRequired(true)),

    async execute(interaction) {
        const confirmation = interaction.options.getString('confirm');

        if (confirmation !== 'CONFIRM RESET') {
            return interaction.reply({
                content: '❌ Safety abort: You must type exact confirmation text `CONFIRM RESET` to run this action.',
                flags: [64]
            });
        }

        const guildId = interaction.guildId;

        try {
            db.emergencyResetGuild(guildId);

            const embed = new EmbedBuilder()
                .setTitle('🚨 EMERGENCY SERVER RESET EXECUTED')
                .setDescription('All user economic data, skill levels, inventories, and stats have been reset to default values.')
                .setColor('#ed4245')
                .addFields(
                    { name: '💰 Wallet Balances', value: 'Reset to `$1,000`', inline: true },
                    { name: '⭐ Skill Levels', value: 'Reset to `Level 1`', inline: true },
                    { name: '🎒 Inventories', value: 'Wiped', inline: true }
                )
                .setFooter({ text: `Executed by ${interaction.user.tag}` })
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            console.error('Reset Error:', error);
            await interaction.reply({ content: '❌ An error occurred during the reset process.', flags: [64] });
        }
    }
};