const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../database.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('addshopitem')
        .setDescription('Add or update an item in the server shop')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addStringOption(option => 
            option.setName('item_id')
                .setDescription('Unique identifier (e.g., carbon_fiber_rod)')
                .setRequired(true))
        .addStringOption(option => 
            option.setName('name')
                .setDescription('Display name (e.g., Carbon Fiber Rod)')
                .setRequired(true))
        .addIntegerOption(option => 
            option.setName('price')
                .setDescription('Cost in dollars')
                .setRequired(true))
        .addStringOption(option => 
            option.setName('description')
                .setDescription('Short description of item bonuses or usage')
                .setRequired(true)),

    async execute(interaction) {
        const guildId = interaction.guildId;
        const rawId = interaction.options.getString('item_id').toLowerCase().replace(/\s+/g, '_');
        const name = interaction.options.getString('name');
        const price = interaction.options.getInteger('price');
        const description = interaction.options.getString('description');

        if (price <= 0) {
            return interaction.reply({ content: '❌ Price must be greater than $0.', flags: [64] });
        }

        db.addShopItem(guildId, rawId, name, price, description);

        await interaction.reply({
            content: `✅ Successfully added **${name}** (\`${rawId}\`) to the shop for **$${price.toLocaleString()}**!\n*Description:*${description}`
        });
    }
};