const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../database.js');
const { getItem } = require('../items/registry.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sellallfish')
        .setDescription('Sell all items located in the fish folder'),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guildId;

        // 1. Get user inventory
        const rows = db.getInventory(userId, guildId);

        if (!rows || rows.length === 0) {
            return interaction.reply({ 
                content: "🎣 Your bucket is empty!", 
                flags: [64] 
            });
        }

        let totalValue = 0;
        let fishSoldCount = 0;
        const fishToSell = [];

        // 2. Filter items by category 'fish'
        rows.forEach(row => {
            const item = getItem(row.item_name);
            
            // Log to console so you can see if it's finding items during testing
            // console.log(`Checking: ${row.item_name} | Found: ${!!item} | Category: ${item?.category}`);

            // Ensure the item exists AND is tagged as a 'fish'
            if (item && item.category === 'fish') {
                totalValue += (item.value * row.quantity);
                fishSoldCount += row.quantity;
                fishToSell.push(row.item_name);
            }
        });

        // 3. If no fish found, stop here
        if (fishToSell.length === 0) {
            return interaction.reply({ 
                content: "🐟 No fish found in your inventory! (Junk and misc items were ignored).", 
                flags: [64] 
            });
        }

        try {
            // 4. Update Database
            // This removes the fish from inventory and adds money to balance
            db.sellSpecificItems(userId, guildId, fishToSell, totalValue);
            
            // 5. Fetch updated stats for the response
            const stats = db.getStats(userId, guildId);
            const balance = stats?.balance ?? 0;
            const netProfit = (stats?.total_earned ?? 0) - (stats?.total_spent ?? 0);

            const embed = new EmbedBuilder()
                .setTitle('🐟 Fish Market: Sale Successful')
                .setColor('#2ecc71')
                .setThumbnail(interaction.user.displayAvatarURL())
                .addFields(
                    { name: '💰 Sale Value', value: `+$${totalValue.toLocaleString()}`, inline: true },
                    { name: '💳 Current Balance', value: `**$${balance.toLocaleString()}**`, inline: true },
                    { name: '📦 Items Sold', value: `${fishSoldCount.toLocaleString()} fish`, inline: true },
                    { name: '📈 Career Net Profit', value: `$${netProfit.toLocaleString()}`, inline: false }
                )
                .setFooter({ text: "Junk items were kept. Use /stats to see full career P/L." })
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });

        } catch (error) {
            console.error("Sale Error:", error);
            await interaction.reply({ 
                content: "❌ Error processing the sale. Please check the bot console.", 
                flags: [64] 
            });
        }
    }
};