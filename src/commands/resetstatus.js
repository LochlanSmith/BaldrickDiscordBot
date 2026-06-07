const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../database.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('resetstatus')
        .setDescription('Forcefully reset an activity lock (Fishing/Gambling)')
        .addUserOption(option => 
            option.setName('target')
                .setDescription('The user to reset (Defaults to you)')
                .setRequired(false)),

    async execute(interaction) {
        // If no user is targeted, use the person who ran the command
        const targetUser = interaction.options.getUser('target') || interaction.user;
        const userId = targetUser.id;
        const guildId = interaction.guildId;

        // Set the database lock to 0 (Free)
        db.setFishingStatus(userId, guildId, 0);

        const isSelf = targetUser.id === interaction.user.id;
        const targetName = isSelf ? "Your" : `**${targetUser.username}'s**`;

        await interaction.reply({
            content: `🔓 ${targetName} status has been forcefully reset to **Free**.`,
            ephemeral: true // Only you see this message to avoid spam
        });
    }
};