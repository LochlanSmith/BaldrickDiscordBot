const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../database.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('profile')
        .setDescription('View your fishing stats, gambling history, and balance'),
    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guildId;

        // Ensure user exists and get their stats
        db.ensureUser(userId, guildId);
        const stats = db.getStats(userId, guildId);

        // Calculations
        const balance = stats.balance || 0;
        const spent = stats.total_spent || 0;
        const earned = stats.total_earned || 0;
        
        // Fishing P/L
        const fishingPnL = earned - spent; 
        const fishPnLText = fishingPnL >= 0 
            ? `📈 +$${fishingPnL.toLocaleString()}` 
            : `📉 -$${Math.abs(fishingPnL).toLocaleString()}`;

        // Gambling P/L
        const gamblingPnL = stats.gambling_net_profit || 0;
        const gambPnLText = gamblingPnL >= 0 
            ? `🟩 +$${gamblingPnL.toLocaleString()}` 
            : `🟥 -$${Math.abs(gamblingPnL).toLocaleString()}`;

        const totalTrips = stats.trip_count || 0;

        // Parse Charter Breakdown
        let charterBreakdown = "No trips recorded yet.";
        try {
            const data = JSON.parse(stats.charter_data || '{}');
            const entries = Object.entries(data);
            if (entries.length > 0) {
                charterBreakdown = entries
                    .map(([zone, count]) => `📍 **${zone.toUpperCase()}**: ${count} trips`)
                    .join('\n');
            }
        } catch (e) {
            console.error("Error parsing charter data:", e);
        }

        // Set embed color based on Fishing P/L (or you could do overall P/L)
        const embedColor = fishingPnL >= 0 ? '#00FF00' : '#FF4500';

        const embed = new EmbedBuilder()
            .setTitle(`👤 Profile: ${interaction.user.username}`)
            .setColor(embedColor)
            .setThumbnail(interaction.user.displayAvatarURL())
            .addFields(
                { name: '💰 Wallet', value: `\`$${balance.toLocaleString()}\``, inline: false },
                { name: '🎣 Fishing P/L', value: `\`${fishPnLText}\``, inline: true },
                { name: '🎰 Gambling P/L', value: `\`${gambPnLText}\``, inline: true },
                { name: '🚢 Total Charters', value: `\`${totalTrips}\` trips`, inline: true },
                { name: '🗺️ Charter Breakdown', value: charterBreakdown }
            )
            .setFooter({ text: 'The house always wins... eventually.' })
            .setTimestamp();

        await interaction.reply({ embeds: [embed] });
    },
};