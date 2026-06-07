const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType } = require('discord.js');
const db = require('../database.js');
const { getItem } = require('../items/registry.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('inventory')
        .setDescription('View your caught fish and items'),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guildId;
        const rows = db.getInventory(userId, guildId);

        if (!rows || rows.length === 0) {
            return interaction.reply({ content: "🎣 Your bucket is empty!", flags: [64] });
        }

        const rarityWeight = {
    'Treasure': 6,   // New rarity added
    'Legendary': 5, 
    'Epic': 4, 
    'Rare': 3, 
    'Uncommon': 2, 
    'Common': 1, 
    'Junk': 0
};

        const processedItems = rows.map(row => {
            const item = getItem(row.item_name);
            return {
                ...row,
                detail: item,
                // Fallback to -1 if item or rarity is missing to prevent crashes
                weight: item?.rarity ? (rarityWeight[item.rarity] ?? -1) : -1
            };
        }).sort((a, b) => b.weight - a.weight);

        const itemsPerPage = 5;
        const totalPages = Math.ceil(processedItems.length / itemsPerPage);
        let currentPage = 0;

        const generateEmbed = (page) => {
            const start = page * itemsPerPage;
            const end = start + itemsPerPage;
            const currentItems = processedItems.slice(start, end);

            let totalValue = 0;
            processedItems.forEach(item => {
                if (item.detail) totalValue += item.detail.value * item.quantity;
            });

            const displayList = currentItems.map(item => {
    if (item.detail && item.detail.rarity) {
        const subTotal = item.detail.value * item.quantity;
        const rarityLabel = `[${item.detail.rarity.toUpperCase()}]`;
        
        // Added ID display here
        const itemId = item.detail.id ? `ID: \`${item.detail.id}\`` : 'ID: `unknown`';

        return `${item.detail.emoji} **${item.detail.name}** \`x${item.quantity}\`\n└ ${rarityLabel} • ${itemId} • $${subTotal.toLocaleString()}`;
    }
    
    return `❓ **${item.item_name}** \`x${item.quantity}\`\n└ [UNKNOWN] • ID: \`none\` • Value Unavailable`;
}).join('\n\n');

            return new EmbedBuilder()
                .setTitle(`🎒 ${interaction.user.username}'s Inventory`)
                .setColor(currentPage === 0 && processedItems[0]?.weight === 5 ? '#FFD700' : '#2F3136')
                .setThumbnail(interaction.user.displayAvatarURL())
                .setDescription(displayList || "No items to display.")
                .addFields({ name: '💰 Net Worth', value: `**$${totalValue.toLocaleString()}**`, inline: true })
                .setFooter({ text: `Page ${page + 1} of ${totalPages} • Total Items: ${processedItems.length}` });
        };

        const getButtons = (page) => {
            return new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('prev')
                    .setLabel('Previous')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(page === 0),
                new ButtonBuilder()
                    .setCustomId('next')
                    .setLabel('Next')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(page === totalPages - 1)
            );
        };

        const response = await interaction.reply({
            embeds: [generateEmbed(0)],
            components: [getButtons(0)],
            fetchReply: true
        });

        const collector = response.createMessageComponentCollector({
            componentType: ComponentType.Button,
            time: 60000
        });

        collector.on('collect', async i => {
            if (i.user.id !== interaction.user.id) return i.reply({ content: "Not yours!", flags: [64] });

            if (i.customId === 'prev') currentPage--;
            else if (i.customId === 'next') currentPage++;

            await i.update({
                embeds: [generateEmbed(currentPage)],
                components: [getButtons(currentPage)]
            });
        });

        collector.on('end', () => {
            interaction.editReply({ components: [] }).catch(() => null);
        });
    }
};