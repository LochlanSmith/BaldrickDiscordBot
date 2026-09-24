const { 
    SlashCommandBuilder, 
    EmbedBuilder, 
    ActionRowBuilder, 
    ButtonBuilder, 
    ButtonStyle,
    ComponentType 
} = require('discord.js');
const db = require('../database.js');

const ITEMS_PER_PAGE = 8; // Fits cleanly into 2 action rows (4 buttons per row)

function buildShopPage(items, pageIndex, userBalance, guildIcon) {
    const totalPages = Math.ceil(items.length / ITEMS_PER_PAGE) || 1;
    const currentPage = Math.max(0, Math.min(pageIndex, totalPages - 1));

    const startIdx = currentPage * ITEMS_PER_PAGE;
    const pageItems = items.slice(startIdx, startIdx + ITEMS_PER_PAGE);

    // 1. Build Embed
    const embed = new EmbedBuilder()
        .setTitle('🏪 Server Marketplace')
        .setDescription(`Click a button below to purchase an item!\n\n💳 **Your Balance:** \`$${userBalance.toLocaleString()}\``)
        .setColor('#f39c12')
        .setFooter({ text: `Page ${currentPage + 1} of ${totalPages}` })
        .setTimestamp();

    if (guildIcon) embed.setThumbnail(guildIcon);

    pageItems.forEach(item => {
        embed.addFields({
            name: `🏷️ ${item.item_name}`,
            value: `**Price:** \`$${item.price.toLocaleString()}\` | \`ID: ${item.item_id}\`\n*${item.description}*`,
            inline: false
        });
    });

    // 2. Build Item Action Rows (Max 4 buttons per row for neat layout)
    const components = [];
    let currentRow = new ActionRowBuilder();

    pageItems.forEach((item, index) => {
        if (index > 0 && index % 4 === 0) {
            components.push(currentRow);
            currentRow = new ActionRowBuilder();
        }

        const btn = new ButtonBuilder()
            .setCustomId(`buy_item_${item.item_id}`)
            .setLabel(`${item.item_name} - $${item.price.toLocaleString()}`)
            .setStyle(userBalance >= item.price ? ButtonStyle.Success : ButtonStyle.Secondary);

        currentRow.addComponents(btn);
    });

    if (currentRow.components.length > 0) {
        components.push(currentRow);
    }

    // 3. Build Navigation Action Row (Row 3 or 5 depending on item count)
    if (totalPages > 1) {
        const navRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`shop_prev_${currentPage}`)
                .setLabel('◀ Previous')
                .setStyle(ButtonStyle.Primary)
                .setDisabled(currentPage === 0),
            new ButtonBuilder()
                .setCustomId(`shop_page_num`)
                .setLabel(`${currentPage + 1} / ${totalPages}`)
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(true),
            new ButtonBuilder()
                .setCustomId(`shop_next_${currentPage}`)
                .setLabel('Next ▶')
                .setStyle(ButtonStyle.Primary)
                .setDisabled(currentPage >= totalPages - 1)
        );

        components.push(navRow);
    }

    return { embeds: [embed], components };
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('displayshop')
        .setDescription('Browse and buy items from the server marketplace'),

    async execute(interaction) {
        const guildId = interaction.guildId;
        const items = db.getShopItems(guildId);

        if (!items || items.length === 0) {
            return interaction.reply({
                content: '🏪 The shop is currently empty! An administrator can add items using `/addshopitem`.',
                flags: [64]
            });
        }

        const userBalance = db.getBalance(interaction.user.id, guildId);
        const guildIcon = interaction.guild.iconURL({ dynamic: true });

        // Initial Page 0 Render
        const pageData = buildShopPage(items, 0, userBalance, guildIcon);
        const response = await interaction.reply({ ...pageData, fetchReply: true });

        // Component Collector for Page Navigation (Active for 2 Minutes)
        const collector = response.createMessageComponentCollector({
            componentType: ComponentType.Button,
            time: 120000 
        });

        collector.on('collect', async i => {
            // Handle Navigation Buttons
            if (i.customId.startsWith('shop_prev_') || i.customId.startsWith('shop_next_')) {
                const parts = i.customId.split('_');
                const action = parts[1]; // 'prev' or 'next'
                const currIdx = parseInt(parts[2], 10);

                const newPage = action === 'prev' ? currIdx - 1 : currIdx + 1;
                const freshItems = db.getShopItems(guildId);
                const freshBalance = db.getBalance(i.user.id, guildId);

                const updatedData = buildShopPage(freshItems, newPage, freshBalance, guildIcon);
                await i.update(updatedData);
            }
        });

        collector.on('end', async () => {
            // Disable navigation controls when timeout expires
            try {
                const disabledRows = response.components.map(row => {
                    const newRow = ActionRowBuilder.from(row);
                    newRow.components.forEach(c => {
                        if (c.data.custom_id?.startsWith('shop_')) {
                            c.setDisabled(true);
                        }
                    });
                    return newRow;
                });
                await interaction.editReply({ components: disabledRows });
            } catch (e) {
                // Ignore if message was deleted
            }
        });
    }
};