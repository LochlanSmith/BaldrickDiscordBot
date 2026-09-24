const { SlashCommandBuilder } = require('discord.js');
const db = require('../database.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('pay')
        .setDescription('Send your coins to another user')
        .addUserOption(opt => opt.setName('target').setDescription('Who to pay').setRequired(true))
        .addIntegerOption(opt => opt.setName('amount').setDescription('Amount to send').setMinValue(1).setRequired(true)),

    async execute(interaction) {
        const senderId = interaction.user.id;
        const guildId = interaction.guildId; // <-- ADDED THIS LINE
        const target = interaction.options.getUser('target');
        const amount = interaction.options.getInteger('amount');

        // 1. Validation Checks
        if (target.id === senderId) {
            return interaction.reply({ content: "❌ You can't pay yourself!", ephemeral: true });
        }
        if (target.bot) {
            return interaction.reply({ content: "🤖 Bots don't need money!", ephemeral: true });
        }

        // 2. Ensure both users exist in the DB
        db.ensureUser(senderId, guildId);
        db.ensureUser(target.id, guildId);

        // 3. Process Transaction
        const result = db.payUser(senderId, target.id, guildId, amount);

        if (!result.success) {
            const currentBalance = db.getBalance(senderId, guildId) || 0;
            return interaction.reply({ 
                content: `❌ Transaction failed! You only have **$${currentBalance.toLocaleString()}**.`, 
                ephemeral: true 
            });
        }

        // 4. Final Confirmation (Public message so everyone sees the transfer)
        await interaction.reply({
            content: `💸 **${interaction.user.username}** paid **${target.username}** 💰**${amount.toLocaleString()}** coins!`
        });
    }
};