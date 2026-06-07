const { SlashCommandBuilder } = require('discord.js');
const db = require('../database.js');
const { allItems } = require('../items/registry.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('gift')
        .setDescription('Send an item from your inventory to another user')
        .addUserOption(opt => opt.setName('target').setDescription('Who to gift').setRequired(true))
        .addStringOption(opt => opt.setName('item_id').setDescription('ID of the item').setRequired(true))
        .addIntegerOption(opt => opt.setName('amount').setDescription('How many to send').setMinValue(1)),

    async execute(interaction) {
        const senderId = interaction.user.id;
        const target = interaction.options.getUser('target');
        const itemId = interaction.options.getString('item_id').toLowerCase();
        const giftQty = interaction.options.getInteger('amount') || 1;
        const guildId = interaction.guild.id;

        const itemData = allItems.find(i => i.id === itemId);
        if (!itemData) return interaction.reply({ content: "❌ Invalid Item ID!", flags: [64] });
        if (target.id === senderId) return interaction.reply({ content: "❌ You cannot gift yourself!", flags: [64] });
        if (target.bot) return interaction.reply({ content: "❌ You cannot gift items to bots!", flags: [64] });

        db.ensureUser(target.id, guildId);

        const success = db.transferItem(senderId, target.id, guildId, itemData.name, giftQty);

        if (!success) {
            return interaction.reply({ 
                content: `❌ You don't have **${giftQty}x** ${itemData.name} in your inventory!`, 
                flags: [64] 
            });
        }

        await interaction.reply({
            content: `🎁 You gave **${giftQty}x** ${itemData.emoji} **${itemData.name}** to **${target.username}**!`
        });
    }
};