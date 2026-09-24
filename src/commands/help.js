const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('help')
        .setDescription('Displays a list of all available commands'),

    async execute(interaction) {
        const commands = interaction.client.commands;

        if (!commands || commands.size === 0) {
            return interaction.reply({
                content: '❌ No commands found.',
                flags: [64]
            });
        }

        // Sort commands alphabetically
        const sortedCommands = Array.from(commands.values()).sort((a, b) => 
            a.data.name.localeCompare(b.data.name)
        );

        // Format command list into a single clean text block
        const commandList = sortedCommands
            .map(cmd => `• \`/${cmd.data.name}\` — ${cmd.data.description || 'No description provided.'}`)
            .join('\n');

        const embed = new EmbedBuilder()
            .setTitle('📖 Command List')
            .setDescription(`Here are all **${sortedCommands.length}** available commands:\n\n${commandList}`)
            .setColor('#5865F2')
            .setFooter({ text: 'Use /[command] to execute a command' })
            .setTimestamp();

        await interaction.reply({ embeds: [embed] });
    }
};