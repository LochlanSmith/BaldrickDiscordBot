const { SlashCommandBuilder } = require('discord.js');
const { runGatheringLoop } = require('../gatheringEngine.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('chop')
        .setDescription('Chop down trees using your Woodcutting skill')
        .addStringOption(option =>
            option.setName('tree')
                .setDescription('Select the type of tree to chop')
                .setRequired(true)
                .addChoices(
                    { name: 'Normal Tree (Lvl 1)', value: 'normal' },
                    { name: 'Oak Tree (Lvl 15)', value: 'oak' },
                    { name: 'Willow Tree (Lvl 30)', value: 'willow' },
                    { name: 'Teak Tree (Lvl 50)', value: 'teak' },
                    { name: 'Yew Tree (Lvl 60)', value: 'yew' }
                )),

    async execute(interaction) {
        await interaction.deferReply();
        const treeChoice = interaction.options.getString('tree');
        await runGatheringLoop(interaction, 'woodcutting', treeChoice, 5);
    }
};