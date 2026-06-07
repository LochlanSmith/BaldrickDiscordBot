const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../database.js');
const { getItem } = require('../items/registry.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sell')
        .setDescription('Sell an item from your inventory for coins')
        .addStringOption(opt => 
            opt.setName('item_id')
               .setDescription('The ID of the item (e.g., small_bass)')
               .setRequired(true))
        .addIntegerOption(opt => 
            opt.setName('amount')
               .setDescription('How many to sell (default: 1)')
               .setMinValue(1)),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guildId;
        const itemIdInput = interaction.options.getString('item_id').toLowerCase();
        const sellAmount = interaction.options.getInteger('amount') || 1;

        // 1. Get the full item object from your registry using the ID
        const itemData = getItem(itemIdInput);

        if (!itemData) {
            return interaction.reply({ 
                content: `❌ \`${itemIdInput}\` is not a valid item ID. Example: \`small_bass\``, 
                flags: [64] 
            });
        }

        // 2. IMPORTANT: We use itemData.name because that's what was saved in saveCatch
        const totalPayout = itemData.value * sellAmount;

        // Note: Check your database.js - if the function is 'sellItemById', use that. 
        // Based on your previous code, it was 'sellItemById'.
        const result = db.sellItemById(userId, guildId, itemData.name, sellAmount, totalPayout);

        if (!result.success) {
            return interaction.reply({ 
                content: `❌ You don't have **${sellAmount}x** ${itemData.name} in your inventory!`, 
                flags: [64] 
            });
        }

        // 3. Get updated stats
        const stats = db.getStats(userId, guildId);
        const netProfit = (stats.total_earned || 0) - (stats.total_spent || 0);

        const embed = new EmbedBuilder()
            .setTitle('💰 Item Sold')
            .setColor('#2ecc71')
            .setDescription(`You sold **${sellAmount}x** ${itemData.emoji || '🐟'} **${itemData.name}**`)
            .addFields(
                { name: '💵 Received', value: `+$${totalPayout.toLocaleString()}`, inline: true },
                { name: '🏦 Balance', value: `$${stats.balance.toLocaleString()}`, inline: true },
                { name: '📈 Career P/L', value: `${netProfit >= 0 ? '+' : '-'}$${Math.abs(netProfit).toLocaleString()}`, inline: false }
            )
            .setTimestamp();

        await interaction.reply({ embeds: [embed] });
    },
};