const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../database.js');
const { allItems } = require('../items/registry.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('give-item')
        .setDescription('Admin Only: Give an item')
        .addUserOption(opt => 
            opt.setName('target')
               .setDescription('The user to receive the item')
               .setRequired(true))
        .addStringOption(opt => 
            opt.setName('item_id')
               .setDescription('The ID of the item')
               .setRequired(true))
        .addIntegerOption(opt =>
            opt.setName('amount')
               .setDescription('How many to give')
               .setMinValue(1)
               .setMaxValue(100))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        const target = interaction.options.getUser('target');
        const itemId = interaction.options.getString('item_id').toLowerCase();
        const amount = interaction.options.getInteger('amount') || 1;
        
        const itemData = allItems.find(i => i.id === itemId);

        if (!itemData) {
            return interaction.reply({ 
                content: `❌ Invalid Item ID! Could not find \`${itemId}\` in the registry.`, 
                flags: [64] 
            });
        }

        db.ensureUser(target.id, interaction.guildId);

        // Loop the saveCatch function to match the requested amount
        // Note: If you frequently give large amounts, consider adding a 
        // db.addItems(userId, guildId, itemName, amount) function to your database.js
        for (let i = 0; i < amount; i++) {
            db.saveCatch(target.id, interaction.guildId, itemData.name);
        }

        await interaction.reply({
            content: `✅ Gave **${amount}x** ${itemData.emoji} **${itemData.name}** to ${target.username}!`
        });
    },
};