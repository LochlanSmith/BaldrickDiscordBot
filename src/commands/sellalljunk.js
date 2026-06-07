const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../database.js');
const { getItem } = require('../items/registry.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sellalljunk')
        .setDescription('Sell all trash and junk items (Old Boots, Cans, etc.)'),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guildId;

        // 1. Get user inventory
        const rows = db.getInventory(userId, guildId);

        if (!rows || rows.length === 0) {
            return interaction.reply({ 
                content: "🗑️ Your inventory is empty!", 
                flags: [64] 
            });
        }

        let totalValue = 0;
        let junkSoldCount = 0;
        const junkToSell = [];

        // 2. Filter items by category 'junk'
        rows.forEach(row => {
            const item = getItem(row.item_name);
            
            // Check for category 'junk' as defined in your registry.js
            if (item && item.category === 'junk') {
                totalValue += (item.value * row.quantity);
                junkSoldCount += row.quantity;
                junkToSell.push(row.item_name);
            }
        });

        // 3. If no junk found, stop here
        if (junkToSell.length === 0) {
            return interaction.reply({ 
                content: "♻️ No junk found in your inventory! Your fish and treasure are safe.", 
                flags: [64] 
            });
        }

        try {
            // 4. Update Database
            db.sellSpecificItems(userId, guildId, junkToSell, totalValue);
            
            // 5. Fetch updated stats for the response
            const stats = db.getStats(userId, guildId);
            const balance = stats?.balance ?? 0;

            const embed = new EmbedBuilder()
                .setTitle('♻️ Scrap Yard: Junk Sold')
                .setColor('#95a5a6') // Gray for junk/trash
                .setThumbnail(interaction.user.displayAvatarURL())
                .addFields(
                    { name: '💰 Total Recouped', value: `+$${totalValue.toLocaleString()}`, inline: true },
                    { name: '💳 New Balance', value: `**$${balance.toLocaleString()}**`, inline: true },
                    { name: '🗑️ Trash Removed', value: `${junkSoldCount.toLocaleString()} items`, inline: true }
                )
                .setFooter({ text: "Cleaned your bucket! Fish and Treasures were kept." })
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });

        } catch (error) {
            console.error("Junk Sale Error:", error);
            await interaction.reply({ 
                content: "❌ Error processing the sale. Please check the bot console.", 
                flags: [64] 
            });
        }
    }
};