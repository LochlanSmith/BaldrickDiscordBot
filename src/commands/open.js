const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../database.js');
const chestItems = require('../items/chest.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('open')
        .setDescription('Open a container using its Item ID')
        .addStringOption(option =>
            option.setName('id')
                .setDescription('The ID of the item to open (e.g., ancient_chest)')
                .setRequired(true)),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guildId;
        const targetId = interaction.options.getString('id').toLowerCase();

        // 1. Check if the item is actually openable
        // (Currently only supporting ancient_chest)
        if (targetId !== 'ancient_chest') {
            return interaction.reply({ 
                content: `❌ The item ID \`${targetId}\` cannot be opened.`, 
                flags: [64] 
            });
        }

        // 2. Check inventory for the chest
        // We look for the item where the ID matches 'ancient_chest'
        const inventory = db.getInventory(userId, guildId);
        const hasChest = inventory.find(i => i.item_name === 'Ancient Chest'); 
        // Note: If you renamed your inventory column to item_id, use i.item_id === targetId

        if (!hasChest || hasChest.quantity <= 0) {
            return interaction.reply({ 
                content: `❌ You don't have an **Ancient Chest** in your inventory!`, 
                flags: [64] 
            });
        }

        // 3. Roll for Rarity (Weighted)
        const roll = Math.random() * 100;
        let selectedRarity;

        if (roll <= 1.0) selectedRarity = 'Treasure';      // 1% (Carbon Fiber Pole)
        else if (roll <= 3.5) selectedRarity = 'Legendary'; // 2.5%
        else if (roll <= 10.0) selectedRarity = 'Epic';     // 6.5%
        else if (roll <= 25.0) selectedRarity = 'Rare';     // 15%
        else if (roll <= 55.0) selectedRarity = 'Uncommon'; // 30%
        else selectedRarity = 'Common';                    // 45%

        // 4. Filter possible loot from chest.js and pick one randomly
        const possibleLoot = Object.values(chestItems).filter(item => item.rarity === selectedRarity);
        const reward = possibleLoot[Math.floor(Math.random() * possibleLoot.length)];

        // 5. Database Transaction: Remove 1 Chest, Add 1 Reward
        try {
            // Using your existing sellItemById to remove the chest (selling 1 for $0)
            db.sellItemById(userId, guildId, 'Ancient Chest', 1, 0);
            
            // Save the new reward (using the reward name/id logic)
            db.saveCatch(userId, guildId, reward.name);
        } catch (error) {
            console.error(error);
            return interaction.reply({ content: "❌ An error occurred while opening the chest." });
        }

        // 6. Send Response Embed
        const embed = new EmbedBuilder()
            .setTitle('🔓 Ancient Chest Opened!')
            .setColor(getRarityColor(reward.rarity))
            .setDescription(`You pried open the lid and found...\n\n${reward.emoji} **${reward.name}**!`)
            .addFields(
                { name: 'Rarity', value: `\`${reward.rarity}\``, inline: true },
                { name: 'Item ID', value: `\`${reward.id}\``, inline: true }
            )
            .setFooter({ text: `Opened by ${interaction.user.username}` });

        if (reward.value > 0) {
            embed.addFields({ name: 'Sell Value', value: `**$${reward.value.toLocaleString()}**`, inline: true });
        } else {
            embed.addFields({ name: 'Special', value: `✨ Treasure Item`, inline: true });
        }

        return interaction.reply({ embeds: [embed] });
    }
};

/**
 * Helper to get embed color based on rarity string
 */
function getRarityColor(rarity) {
    const colors = {
        'Treasure': '#FFD700',   // Gold
        'Legendary': '#FF8C00',  // Orange
        'Epic': '#A020F0',       // Purple
        'Rare': '#0000FF',       // Blue
        'Uncommon': '#00FF00',   // Green
        'Common': '#808080'      // Grey
    };
    return colors[rarity] || '#FFFFFF';
}