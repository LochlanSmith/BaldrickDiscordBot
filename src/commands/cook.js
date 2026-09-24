const { SlashCommandBuilder } = require('discord.js');
const { processRecipe } = require('../processingEngine.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('cook')
        .setDescription('Prepare raw fish and ingredients into cooked meals')
        .addStringOption(option =>
            option.setName('recipe')
                .setDescription('Select meal to cook')
                .setRequired(true)
                .addChoices(
                    { name: 'Cooked Common Fish (Cook Lvl 1 / FM Lvl 1)', value: 'cooked_common_fish' },
                    { name: 'Cooked Uncommon Fish (Cook Lvl 15 / FM Lvl 10)', value: 'cooked_uncommon_fish' },
                    { name: 'Cooked Rare Fish (Cook Lvl 35 / FM Lvl 25)', value: 'cooked_rare_fish' },
                    { name: 'Cooked Epic Fish (Cook Lvl 60 / FM Lvl 45)', value: 'cooked_epic_fish' },
                    { name: 'Cooked Legendary Fish (Cook Lvl 85 / FM Lvl 70)', value: 'cooked_legendary_fish' },
                    { name: 'Berry Pie (Cook Lvl 20 / FM Lvl 15)', value: 'berry_pie' },
                    { name: 'Mushroom Stew (Cook Lvl 30 / FM Lvl 25)', value: 'mushroom_stew' },
                    { name: 'Fisherman\'s Feast (Cook Lvl 50 / FM Lvl 45)', value: 'fisherman_feast' }
                ))
        .addIntegerOption(option =>
            option.setName('amount')
                .setDescription('Number of times to cook recipe')
                .setMinValue(1)
                .setMaxValue(50)),

    async execute(interaction) {
        await interaction.deferReply();
        const recipeChoice = interaction.options.getString('recipe');
        const amount = interaction.options.getInteger('amount') || 1;

        await processRecipe(interaction, 'cooking', recipeChoice, amount);
    }
};