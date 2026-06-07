const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('charter')
        .setDescription('Pay for a boat charter to a new fishing location'),

    async execute(interaction) {
        const embed = new EmbedBuilder()
            .setTitle('⚓ Available Fishing Charters')
            .setDescription('Select a destination. Travel fees are non-refundable!')
            .addFields(
                { name: '🏞️ Lake', value: 'Cost: **$600**\n*Calm waters.*', inline: true },
                { name: '🛶 River', value: 'Cost: **$1,000**\n*Fast currents.*', inline: true },
                { name: '🌊 Ocean', value: 'Cost: **$3,000**\n*Saltwater giants.*', inline: true },
                { name: '🌑 Deep Sea', value: 'Cost: **$10,000**\n*The crushing abyss.*', inline: true },
                { name: '☣️ Sewer', value: 'Cost: **$100**\n*Pure junk (and treasure?).*', inline: true } // New Field
            )
            .setColor('#2b2d31');

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('charter_lake')
                .setLabel('Lake ($600)')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId('charter_river')
                .setLabel('River ($1,000)')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('charter_ocean')
                .setLabel('Ocean ($3,000)')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('charter_deep_sea')
                .setLabel('Deep Sea ($10,000)')
                .setStyle(ButtonStyle.Danger),
            new ButtonBuilder()
                .setCustomId('charter_sewer') // New Button
                .setLabel('Sewer ($100)')
                .setStyle(ButtonStyle.Secondary)
        );

        await interaction.reply({ embeds: [embed], components: [buttons], ephemeral: true });
    }
};