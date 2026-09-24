const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const db = require('../database.js');

const suits = ['♠', '♥', '♦', '♣'];
const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

const getRankValue = (rank) => ranks.indexOf(rank) + 2; // 2 through 14 (Ace high)

const createDeck = () => {
    let deck = [];
    for (const suit of suits) {
        for (const rank of ranks) {
            deck.push({ suit, rank, value: getRankValue(rank) });
        }
    }
    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
};

const formatCard = (card) => `\`${card.rank}${card.suit}\``;

// Calculate payout multiplier based on winning probability minus house edge (5%)
const calculateMultipliers = (currentVal) => {
    const totalOutcomes = 12; // 12 other rank possibilities
    const higherOutcomes = 14 - currentVal;
    const lowerOutcomes = currentVal - 2;

    const houseEdgeMargin = 0.95; // 95% RTP (5% House Edge)

    const higherMult = higherOutcomes > 0 ? (12 / higherOutcomes) * houseEdgeMargin : 0;
    const lowerMult = lowerOutcomes > 0 ? (12 / lowerOutcomes) * houseEdgeMargin : 0;

    return {
        higher: Math.max(1.05, parseFloat(higherMult.toFixed(2))),
        lower: Math.max(1.05, parseFloat(lowerMult.toFixed(2)))
    };
};

module.exports = {
    data: new SlashCommandBuilder()
        .setName('higherlower')
        .setDescription('Casino High-Low card game with progressive multipliers.')
        .addIntegerOption(option =>
            option.setName('bet')
                .setDescription('Initial wager')
                .setRequired(true)
                .setMinValue(1)),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guildId;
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

        const deck = createDeck();
        let currentCard = deck.pop();
        let currentPot = bet;
        let streak = 0;
        let active = true;
        let cardHistory = [formatCard(currentCard)];

        const response = await interaction.deferReply({ fetchReply: true });

        while (active) {
            const mults = calculateMultipliers(currentCard.value);

            const embed = new EmbedBuilder()
                .setTitle('🃏 HIGHER OR LOWER')
                .setColor('#2B2D31')
                .setDescription(`Current Card: ${formatCard(currentCard)}\n\n*Predict if the next card drawn will be higher or lower in rank.*`)
                .addFields(
                    { name: 'Current Pot', value: `\`$${Math.floor(currentPot).toLocaleString()}\``, inline: true },
                    { name: 'Streak', value: `\`${streak}\``, inline: true },
                    { name: 'Card History', value: cardHistory.join(' → '), inline: false }
                );

            const row = new ActionRowBuilder();

            if (currentCard.value < 14) {
                row.addComponents(
                    new ButtonBuilder()
                        .setCustomId('hl_higher')
                        .setLabel(`Higher (${mults.higher}x)`)
                        .setStyle(ButtonStyle.Success)
                );
            }

            if (currentCard.value > 2) {
                row.addComponents(
                    new ButtonBuilder()
                        .setCustomId('hl_lower')
                        .setLabel(`Lower (${mults.lower}x)`)
                        .setStyle(ButtonStyle.Danger)
                );
            }

            if (streak > 0) {
                row.addComponents(
                    new ButtonBuilder()
                        .setCustomId('hl_cashout')
                        .setLabel(`Cash Out ($${Math.floor(currentPot).toLocaleString()})`)
                        .setStyle(ButtonStyle.Primary)
                );
            }

            await interaction.editReply({ embeds: [embed], components: [row] });

            try {
                const btn = await response.awaitMessageComponent({
                    filter: i => i.user.id === userId && i.customId.startsWith('hl_'),
                    time: 30000
                });

                await btn.deferUpdate();

                if (btn.customId === 'hl_cashout') {
                    active = false;
                    const finalPayout = Math.floor(currentPot);
                    const profit = finalPayout - bet;

                    db.addBalance(userId, guildId, finalPayout);
                    db.trackGamblingStats(userId, guildId, profit);

                    embed.setColor('#57F287')
                        .setTitle('🃏 HIGHER OR LOWER — CASH OUT')
                        .setDescription(`You cashed out with a pot of **$${finalPayout.toLocaleString()}**!\n\n**Net Profit:** \`+$${profit.toLocaleString()}\``);

                    await interaction.editReply({ embeds: [embed], components: [] });
                    break;
                }

                const nextCard = deck.pop();
                cardHistory.push(formatCard(nextCard));

                const choice = btn.customId.replace('hl_', ''); // 'higher' or 'lower'
                const isHigher = nextCard.value > currentCard.value;
                const isLower = nextCard.value < currentCard.value;
                const isTie = nextCard.value === currentCard.value;

                if (isTie) {
                    // Tie Penalty: House retains 50% of wager pot
                    active = false;
                    const pushReturn = Math.floor(currentPot * 0.5);
                    const netLoss = bet - pushReturn;

                    if (pushReturn > 0) db.addBalance(userId, guildId, pushReturn);
                    db.trackGamblingStats(userId, guildId, -netLoss);

                    embed.setColor('#FEE75C')
                        .setTitle('🃏 HIGHER OR LOWER — TIE (PUSH)')
                        .setDescription(`Drawn card was ${formatCard(nextCard)} (Same Rank).\n\n**Push Rule:** You retain 50% of the pot (\`$${pushReturn.toLocaleString()}\`).`);

                    await interaction.editReply({ embeds: [embed], components: [] });
                    break;
                }

                const won = (choice === 'higher' && isHigher) || (choice === 'lower' && isLower);

                if (won) {
                    const chosenMult = choice === 'higher' ? mults.higher : mults.lower;
                    currentPot = Math.floor(currentPot * chosenMult);
                    streak += 1;
                    currentCard = nextCard;
                } else {
                    active = false;
                    db.trackGamblingStats(userId, guildId, -bet);

                    embed.setColor('#ED4245')
                        .setTitle('🃏 HIGHER OR LOWER — LOSS')
                        .setDescription(`Next card was ${formatCard(nextCard)}.\n\nYou lost your pot of \`$${Math.floor(currentPot).toLocaleString()}\`.`);

                    await interaction.editReply({ embeds: [embed], components: [] });
                    break;
                }

            } catch (err) {
                // Timeout auto-cashout
                active = false;
                const finalPayout = Math.floor(currentPot);
                const profit = finalPayout - bet;

                db.addBalance(userId, guildId, finalPayout);
                db.trackGamblingStats(userId, guildId, profit);

                embed.setColor('#57F287')
                    .setTitle('🃏 HIGHER OR LOWER — AUTO CASH OUT')
                    .setDescription(`Session timed out. Automatically cashed out **$${finalPayout.toLocaleString()}**.`);

                await interaction.editReply({ embeds: [embed], components: [] });
            }
        }

        db.setFishingStatus(userId, guildId, 0);
    }
};