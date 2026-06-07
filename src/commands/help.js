const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('help')
        .setDescription('List all available commands and learn how to play'),
    async execute(interaction) {
        const { commands } = interaction.client;

        const embed = new EmbedBuilder()
            .setTitle('🎣 Fishing Bot: Guide & Commands')
            .setColor('#3498db')
            .setThumbnail(interaction.client.user.displayAvatarURL())
            .setDescription(
                "Welcome to the ultimate fishing simulator! Use the commands below to start your career. " +
                "Earn money by catching fish, sell them to increase your balance, and climb the leaderboard."
            )
            .addFields(
                { 
                    name: '🎮 Gameplay Commands', 
                    value: commands
                        .filter(cmd => ['fish', 'sell', 'inventory', 'profile'].includes(cmd.data.name))
                        .map(cmd => `**/${cmd.data.name}**: ${cmd.data.description}`)
                        .join('\n') || 'None'
                },
                { 
                    name: '📈 Economy & Social', 
                    value: commands
                        .filter(cmd => ['balance', 'pay', 'leaderboard'].includes(cmd.data.name))
                        .map(cmd => `**/${cmd.data.name}**: ${cmd.data.description}`)
                        .join('\n') || 'None'
                },
                {
                    name: '💡 Pro Tips',
                    value: "• Different locations cost more but have higher rewards.\n• Check your `/profile` to see if you are actually making a profit!\n• Don't forget to `/sell` your catch to get your money back."
                }
            )
            .setFooter({ text: 'Tight lines and good luck!' })
            .setTimestamp();

        await interaction.reply({ embeds: [embed] });
    },
};