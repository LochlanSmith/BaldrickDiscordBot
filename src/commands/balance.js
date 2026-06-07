const { SlashCommandBuilder } = require('discord.js');
const db = require('../database.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('balance')
        .setDescription('Check your coins'),
    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guild.id;

        // 1. Ensure user exists
        db.ensureUser(userId, guildId);
        
        // 2. Fetch balance with a safety fallback to 0
        const rawBalance = db.getBalance(userId, guildId);
        const balance = rawBalance ?? 0; 

        // 3. Reply using flags for ephemeral response
        await interaction.reply({ content: `Your current balance is ${balance} coins!`, ephemeral: true });
    }
};

