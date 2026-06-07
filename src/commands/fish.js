// src/commands/fish.js

const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const db = require('../database.js');
const rarityXpMapping = require('../../src/rarity_xp_mapping');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('fish')
        .setDescription('Cast your line for a free single catch'),
    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guildId;
        db.ensureUser(userId, guildId);
        const equippedId = db.getEquipped(userId, guildId);

        // --- ROD PROGRESSION LOGIC ---
        const canRiver = (equippedId === 'improved_rod' || equippedId === 'carbon_fiber_rod');
        const canOcean = (equippedId === 'carbon_fiber_rod');
        const isFishingRod = ['flimsy_rod', 'improved_rod', 'carbon_fiber_rod'].includes(equippedId);

        if (!isFishingRod) {
            return interaction.reply({
                content: "❌ **No Fishing Rod Equipped!**\nYou need to equip a Flimsy, Improved, or Carbon Fiber rod to fish manually.",
                flags: [64]
            });
        }

        const embed = new EmbedBuilder()
            .setTitle('🎣 Manual Fishing')
            .setDescription('Select a location. Higher-tier rods unlock more areas.')
            .addFields(
                { name: '🎒 Gear', value: `\`${equippedId.replace('_', ' ').toUpperCase()}\``, inline: true },
                { name: '💰 Cost', value: 'FREE', inline: true }
            )
            .setColor('#3498db');
        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('fish_sewer')
                .setLabel('Sewer')
                .setStyle(ButtonStyle.Secondary), // Everyone with a rod can Sewer
            new ButtonBuilder()
                .setCustomId('fish_lake')
                .setLabel('Lake')
                .setStyle(ButtonStyle.Primary),   // Everyone with a rod can Lake
            new ButtonBuilder()
                .setCustomId('fish_river')
                .setLabel('River')
                .setStyle(ButtonStyle.Success)
                .setDisabled(!canRiver),          // Improved or Carbon only
            new ButtonBuilder()
                .setCustomId('fish_ocean')
                .setLabel('Ocean')
                .setStyle(ButtonStyle.Danger)
                .setDisabled(!canOcean)           // Carbon only
        );

        const collector = interaction.channel.createMessageComponentCollector({
            filter: i => i.user.id === interaction.user.id,
            time: 60000 // Collect for 1 minute
        });

        collector.on('collect', async i => {
            if (i.customId.startsWith('fish_')) {
                const location = i.customId.split('_')[1];
                const fishData = require('../../src/fish_data'); // Assuming you have a fish data file
                const availableFish = Object.entries(fishData).filter(([id, fish]) => fish.location === location);

                if (availableFish.length === 0) {
                    return i.reply({ content: 'No fish available at this location.', ephemeral: true });
                }

                // Randomly select a fish based on rarity weights
                const totalWeight = availableFish.reduce((sum, [, fish]) => sum + rarityXpMapping[fish.rarity], 0);
                let randomValue = Math.random() * totalWeight;

                for (const [id, fish] of availableFish) {
                    if (randomValue < rarityXpMapping[fish.rarity]) {
                        const xpGain = rarityXpMapping[fish.rarity];
                        db.addXP(userId, guildId, xpGain); // Add XP to the user

                        await i.reply({
                            content: `You caught a ${fish.name} (${fish.emoji}) and gained ${xpGain} XP in Fishing!`,
                            embeds: [
                                new EmbedBuilder()
                                    .setTitle('🎣 You Caught a Fish!')
                                    .setDescription(`You landed a **${fish.name}** at the ${location}!`)
                                    .setImage(fish.image) // Assuming each fish has an image
                                    .setColor('#3498db')
                            ],
                            ephemeral: true
                        });
                        break;
                    }
                    randomValue -= rarityXpMapping[fish.rarity];
                }

                collector.stop();
            }
        });

        collector.on('end', collected => {
            if (collected.size === 0) {
                interaction.editReply({ content: 'You took too long to choose. Try again!', components: [] });
            }
        });

        await interaction.reply({ embeds: [embed], components: [buttons] });
    },
};