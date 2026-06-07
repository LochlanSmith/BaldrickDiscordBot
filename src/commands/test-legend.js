const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { runFishingLoop } = require('../fishingLogic.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('test-legend')
        .setDescription('Owner Only: Tests 5 casts with 1/6 Legendary chance')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        await interaction.deferReply();
        
        // Pass location, cost (0), and a test configuration object
        await runFishingLoop(interaction, 'deep_sea', 0, {
            isTest: true,
            iterations: 2,
            legendaryChance: 1,
        }); 
    },
};