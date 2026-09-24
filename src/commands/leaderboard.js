const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../database.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('leaderboard')
        .setDescription('View top server players')
        .addStringOption(option =>
            option.setName('category')
                .setDescription('The category to view the leaderboard for')
                .setRequired(false)
                .addChoices(
                    { name: '💰 Cash Balance', value: 'balance' },
                    { name: '📈 Total Earned', value: 'total_earned' },
                    { name: '🎣 Fishing XP', value: 'fishing' },
                    { name: '🪓 Woodcutting XP', value: 'woodcutting' },
                    { name: '⛏️ Mining XP', value: 'mining' },
                    { name: '🔥 Firemaking XP', value: 'firemaking' },
                    { name: '🍳 Cooking XP', value: 'cooking' }
                )),

    async execute(interaction) {
        const guildId = interaction.guildId;
        const category = interaction.options.getString('category') || 'balance';

        // Check database for top 10 rankings
        const rows = typeof db.getLeaderboard === 'function' 
            ? db.getLeaderboard(guildId, category, 10) 
            : [];

        if (!rows || rows.length === 0) {
            return interaction.reply({ content: '📊 No player data recorded for this leaderboard category yet!', flags: [64] });
        }

        const categoryTitles = {
            balance: '💰 Wealth Leaderboard (Balance)',
            total_earned: '📈 Career Revenue Leaderboard',
            fishing: '🎣 Fishing Master Leaderboard',
            woodcutting: '🪓 Woodcutting Leaderboard',
            mining: '⛏️ Mining Leaderboard',
            firemaking: '🔥 Firemaking Leaderboard',
            cooking: '🍳 Cooking Leaderboard'
        };

        const ranks = ['🥇', '🥈', '🥉'];
        let description = '';

        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            const medal = ranks[i] || `**#${i + 1}**`;
            
            // Format score according to type (currency vs XP)
            const isCurrency = ['balance', 'total_earned'].includes(category);
            const scoreFormatted = isCurrency 
                ? `$${row.score.toLocaleString()}` 
                : `${row.score.toLocaleString()} XP`;

            description += `${medal} <@${row.user_id}> — **${scoreFormatted}**\n`;
        }

        const embed = new EmbedBuilder()
            .setTitle(categoryTitles[category] || '📊 Server Leaderboard')
            .setDescription(description)
            .setColor('#f1c40f')
            .setTimestamp();

        await interaction.reply({ embeds: [embed] });
    }
};