const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../database.js');

const JOBS = [
    "cleaned out the local docks",
    "repaired damaged fishing nets",
    "guided a tour around the lake",
    "cleaned the tavern kitchen",
    "helped unload cargo containers at the wharf",
    "chopped firewood for the village blacksmith",
    "hauled ore carts out of the local quarry"
];

module.exports = {
    data: new SlashCommandBuilder()
        .setName('work')
        .setDescription('Perform odd jobs to earn cash (15m cooldown)'),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guildId;

        db.ensureUser(userId, guildId);

        const lastWorked = db.getLastWorked(userId, guildId);
        const now = Date.now();
        const cooldownMs = 15 * 60 * 1000; // 15 Minutes

        if (now - lastWorked < cooldownMs) {
            const nextAvailable = Math.floor((lastWorked + cooldownMs) / 1000);
            return interaction.reply({
                content: `⏳ You are tired! You can work again <t:${nextAvailable}:R>.`,
                flags: [64]
            });
        }

        // Calculate earnings ($150 - $450)
        const pay = Math.floor(Math.random() * 301) + 150;
        const randomJob = JOBS[Math.floor(Math.random() * JOBS.length)];

        db.addBalance(userId, guildId, pay);
        db.updateLastWorked(userId, guildId, now);

        const newBalance = db.getBalance(userId, guildId);

        const embed = new EmbedBuilder()
            .setTitle('🛠️ Shift Complete!')
            .setDescription(`You **${randomJob}** and earned **$${pay.toLocaleString()}**!`)
            .setColor('#2ecc71')
            .addFields({ name: '💰 Current Wallet', value: `\`$${newBalance.toLocaleString()}\`` })
            .setFooter({ text: 'Come back in 15 minutes for your next shift!' })
            .setTimestamp();

        await interaction.reply({ embeds: [embed] });
    }
};