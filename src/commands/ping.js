const { SlashCommandBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ping')
        .setDescription('Replies with the bot latency!'),
    async execute(interaction) {
        // Sent a "thinking" message first
        const sent = await interaction.reply({ content: 'Pinging...', fetchReply: true, ephemeral: true });
        
        // Calculate the round-trip latency
        const latency = sent.createdTimestamp - interaction.createdTimestamp;
        const apiWeight = Math.round(interaction.client.ws.ping);

        await interaction.editReply(`🏓 **Pong!**\n**Roundtrip:** ${latency}ms\n**Websocket:** ${apiWeight}ms`);
    },
};