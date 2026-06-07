const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../database.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('give-money')
        .setDescription('Admin Only: Give coins to a user in this server')
        .addUserOption(opt => opt.setName('target').setDescription('The user').setRequired(true))
        .addIntegerOption(opt => opt.setName('amount').setDescription('Amount of coins').setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        const target = interaction.options.getUser('target');
        const amount = interaction.options.getInteger('amount');
        const guildId = interaction.guild.id;

        // 1. First, make sure they have a row in the database
        db.ensureUser(target.id, guildId);

        // 2. Use the addBalance function we added to database.js
        db.addBalance(target.id, guildId, amount);

        await interaction.reply(`💸 Added **${amount}** coins to ${target.username}'s server balance!`);
    },
};