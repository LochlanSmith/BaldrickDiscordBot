const { SlashCommandBuilder } = require('discord.js');
const { processRecipe } = require('../processingEngine.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('smith')
        .setDescription('Smelt ores into metal bars or craft weapons and armor')
        .addStringOption(option =>
            option.setName('recipe')
                .setDescription('Select bar or item to craft')
                .setRequired(true)
                .addChoices(
                    { name: 'Bronze Bar (Lvl 1 Smithing)', value: 'bronze_bar' },
                    { name: 'Bronze Shortsword (Lvl 5 Smithing)', value: 'bronze_shortsword' },
                    { name: 'Bronze Platebody (Lvl 12 Smithing)', value: 'bronze_platebody' },
                    { name: 'Iron Bar (Lvl 15 Smithing)', value: 'iron_bar' },
                    { name: 'Iron Broadsword (Lvl 20 Smithing)', value: 'iron_broadsword' },
                    { name: 'Iron Platebody (Lvl 30 Smithing)', value: 'iron_platebody' },
                    { name: 'Gold Bar (Lvl 40 Smithing)', value: 'gold_bar' },
                    { name: 'Mithril Bar (Lvl 60 Smithing)', value: 'mithril_bar' },
                    { name: 'Mithril Pickaxe (Lvl 65 Smithing)', value: 'mithril_pickaxe' }
                ))
        .addIntegerOption(option =>
            option.setName('amount')
                .setDescription('Quantity to craft')
                .setMinValue(1)
                .setMaxValue(50)),

    async execute(interaction) {
        await interaction.deferReply();
        const recipeChoice = interaction.options.getString('recipe');
        const amount = interaction.options.getInteger('amount') || 1;

        await processRecipe(interaction, 'smithing', recipeChoice, amount);
    }
};