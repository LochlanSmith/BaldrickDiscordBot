const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../database.js');
const { getItem } = require('../items/registry.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('equip')
        .setDescription('Equip a rod from your inventory')
        .addStringOption(option => 
            option.setName('id')
                .setDescription('The ID of the rod (e.g., flimsy_rod, improved_rod)')
                .setRequired(true)),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guildId;
        const itemId = interaction.options.getString('id').toLowerCase();

        // 1. Get item data
        const item = getItem(itemId);
        if (!item) return interaction.reply({ content: "❌ That item doesn't exist!", flags: [64] });

        // 2. Strict check: Is it a rod?
        if (!itemId.includes('rod')) {
            return interaction.reply({ content: "❌ You can only equip items categorized as rods.", flags: [64] });
        }

        // 3. Inventory check: Does the user own it?
        const inventory = db.getInventory(userId, guildId);
        const hasItem = inventory.some(row => {
            const detail = getItem(row.item_name);
            return detail && detail.id === itemId && row.quantity > 0;
        });

        if (!hasItem) {
            return interaction.reply({ 
                content: `❌ You don't have **${item.name}** in your inventory!`, 
                flags: [64] 
            });
        }

        // 4. Update Database
        db.setEquipped(userId, guildId, itemId);

        const embed = new EmbedBuilder()
            .setTitle('🎣 Gear Equipped')
            .setDescription(`You are now holding your **${item.name}**!`)
            .setColor('#2ecc71')
            .setThumbnail(interaction.user.displayAvatarURL());

        await interaction.reply({ embeds: [embed] });
    }
};