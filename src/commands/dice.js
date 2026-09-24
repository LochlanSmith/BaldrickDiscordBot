const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../database.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('dice')
        .setDescription('Bet on a 6-sided die roll (Pays 6x on exact match).')
        .addIntegerOption(option =>
            option.setName('number')
                .setDescription('The number you predict (1-6)')
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(6))
        .addIntegerOption(option =>
            option.setName('bet')
                .setDescription('Wager amount')
                .setRequired(true)
                .setMinValue(1)),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guildId;
        const predictedNum = interaction.options.getInteger('number');
        const bet = interaction.options.getInteger('bet');

        const balance = db.getBalance(userId, guildId);
        if (balance < bet) {
            return interaction.reply({
                content: `Insufficient funds. Your current balance is \`$${balance.toLocaleString()}\`.`,
                flags: 64
            });
        }

        if (db.isUserBusy(userId, guildId)) {
            return interaction.reply({
                content: 'You are currently active in another session.',
                flags: 64
            });
        }

        db.setFishingStatus(userId, guildId, 1);
        db.subtractBalance(userId, guildId, bet);

        // Roll die (1 to 6)
        const roll = Math.floor(Math.random() * 6) + 1;
        const isWin = roll === predictedNum;

        let profit = 0;
        let embedColor = '#ED4245'; // Loss Red
        let title = '🎲 DICE ROLL — LOSS';
        let description = `You predicted **${predictedNum}**, but the die rolled **${roll}**.\n\nYou lost \`$${bet.toLocaleString()}\`.`;

        if (isWin) {
            const totalPayout = bet * 6;
            profit = totalPayout - bet; // 5x net profit
            db.addBalance(userId, guildId, totalPayout);

            embedColor = '#57F287'; // Win Green
            title = '🎲 DICE ROLL — JACKPOT!';
            description = `You predicted **${predictedNum}** and the die rolled **${roll}**!\n\n🎉 **Payout:** \`+$${profit.toLocaleString()}\` (6x Wager)`;
        }

        db.trackGamblingStats(userId, guildId, isWin ? profit : -bet);
        db.setFishingStatus(userId, guildId, 0);

        const diceIcons = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣'];

        const embed = new EmbedBuilder()
            .setTitle(title)
            .setColor(embedColor)
            .setDescription(description)
            .addFields(
                { name: 'Prediction', value: `\`${predictedNum}\``, inline: true },
                { name: 'Outcome', value: `${diceIcons[roll - 1]} \`${roll}\``, inline: true },
                { name: 'Wager', value: `\`$${bet.toLocaleString()}\``, inline: true }
            )
            .setFooter({ text: `New Balance: $${db.getBalance(userId, guildId).toLocaleString()}` });

        await interaction.reply({ embeds: [embed] });
    }
};