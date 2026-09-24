const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../database.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('unequip')
        .setDescription('Unequip your tools or gear')
        .addStringOption(option =>
            option.setName('slot')
                .setDescription('The equipment slot to unequip (default: all)')
                .addChoices(
                    { name: 'All Equipment', value: 'all' },
                    { name: 'Axe', value: 'axe' },
                    { name: 'Pickaxe', value: 'pickaxe' },
                    { name: 'Fishing Rod', value: 'rod' }
                )),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guildId;
        const slot = interaction.options.getString('slot') || 'all';

        db.ensureUser(userId, guildId);

        let description = '';

        if (slot === 'all') {
            db.setEquippedAxe(userId, guildId, null);
            db.setEquippedPickaxe(userId, guildId, null);
            db.setEquipped(userId, guildId, null);
            description = '🧹 Unequipped **all** tools (Axe, Pickaxe, and Fishing Rod).';
        } else if (slot === 'axe') {
            db.setEquippedAxe(userId, guildId, null);
            description = '🪓 Unequipped your **Axe**.';
        } else if (slot === 'pickaxe') {
            db.setEquippedPickaxe(userId, guildId, null);
            description = '⛏️ Unequipped your **Pickaxe**.';
        } else if (slot === 'rod') {
            db.setEquipped(userId, guildId, null);
            description = '🎣 Unequipped your **Fishing Rod**.';
        }

        const embed = new EmbedBuilder()
            .setTitle('⚙️ Gear Unequipped')
            .setDescription(description)
            .setColor('#e74c3c')
            .setThumbnail(interaction.user.displayAvatarURL());

        await interaction.reply({ embeds: [embed] });
    }
};