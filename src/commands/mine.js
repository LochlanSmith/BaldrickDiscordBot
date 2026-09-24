const { SlashCommandBuilder } = require('discord.js');
const { runGatheringLoop } = require('../gatheringEngine.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('mine')
        .setDescription('Mine ores from rocks using your Mining skill')
        .addStringOption(option =>
            option.setName('ore')
                .setDescription('Select the type of ore to mine')
                .setRequired(true)
                .addChoices(
                    { name: 'Copper Ore (Lvl 1)', value: 'copper' },
                    { name: 'Tin Ore (Lvl 1)', value: 'tin' },
                    { name: 'Iron Ore (Lvl 15)', value: 'iron' },
                    { name: 'Gold Ore (Lvl 40)', value: 'gold' },
                    { name: 'Mithril Ore (Lvl 60)', value: 'mithril' }
                )),

    async execute(interaction) {
        await interaction.deferReply();
        const oreChoice = interaction.options.getString('ore');
        await runGatheringLoop(interaction, 'mining', oreChoice, 5);
    }
};