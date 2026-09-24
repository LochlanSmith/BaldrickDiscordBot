const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');
const db = require('../database.js');

const activeBlackjackGames = new Map();

// --- CARD & DECK HELPERS ---
const suits = ['♠', '♥', '♦', '♣'];
const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

const getCardValue = (rank) => {
    if (['J', 'Q', 'K'].includes(rank)) return 10;
    if (rank === 'A') return 11;
    return parseInt(rank, 10);
};

const createDeck = (decks = 4) => {
    let deck = [];
    for (let i = 0; i < decks; i++) {
        for (const suit of suits) {
            for (const rank of ranks) {
                deck.push({ suit, rank, value: getCardValue(rank) });
            }
        }
    }
    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
};

const calculateHand = (cards) => {
    let sum = 0;
    let aces = 0;
    for (const card of cards) {
        sum += card.value;
        if (card.rank === 'A') aces += 1;
    }
    while (sum > 21 && aces > 0) {
        sum -= 10;
        aces -= 1;
    }
    return sum;
};

const formatCards = (cards, hidden = false) => {
    if (hidden && cards.length > 0) {
        return `\`${cards[0].rank}${cards[0].suit}\` \`??\``;
    }
    return cards.map(c => `\`${c.rank}${c.suit}\``).join(' ');
};

module.exports = {
    data: new SlashCommandBuilder()
        .setName('blackjack')
        .setDescription('High-stakes multiplayer Blackjack table.')
        .addIntegerOption(option =>
            option.setName('bet')
                .setDescription('Base wager for the hand')
                .setRequired(true)
                .setMinValue(1)),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guildId;
        const channelId = interaction.channelId;
        const bet = interaction.options.getInteger('bet');

        if (activeBlackjackGames.has(channelId)) {
            return interaction.reply({ content: 'A Blackjack game is currently in progress in this channel.', flags: 64 });
        }

        const balance = db.getBalance(userId, guildId);
        if (balance < bet) {
            return interaction.reply({ content: `Insufficient funds. Your current balance is \`$${balance.toLocaleString()}\`.`, flags: 64 });
        }

        if (db.isUserBusy(userId, guildId)) {
            return interaction.reply({ content: 'You are currently active in another session.', flags: 64 });
        }

        const gameState = {
            channelId,
            guildId,
            status: 'lobby',
            deck: createDeck(),
            dealer: { cards: [] },
            players: [
                {
                    id: userId,
                    username: interaction.user.username,
                    insuranceBet: 0,
                    hands: [{ cards: [], bet: bet, status: 'playing', isSplitAce: false }]
                }
            ],
            message: null
        };

        activeBlackjackGames.set(channelId, gameState);
        db.setFishingStatus(userId, guildId, 1);
        db.subtractBalance(userId, guildId, bet);

        const lobbyEmbed = new EmbedBuilder()
            .setTitle('BLACKJACK TABLE')
            .setColor('#2B2D31')
            .setDescription(`**Host:** ${interaction.user.username}\n**Stakes:** \`$${bet.toLocaleString()}\` per hand\n\nWaiting for players... (Auto-start in 20s)`)
            .addFields({
                name: 'Players Joined (1/4)',
                value: `\`1.\` ${interaction.user.username}`
            });

        const joinRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('bj_join').setLabel('Join Table').setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('bj_start').setLabel('Deal Cards').setStyle(ButtonStyle.Success)
        );

        const responseMessage = await interaction.reply({ embeds: [lobbyEmbed], components: [joinRow], fetchReply: true });
        gameState.message = responseMessage;

        const lobbyCollector = responseMessage.createMessageComponentCollector({ time: 20000 });

        lobbyCollector.on('collect', async i => {
            if (i.customId === 'bj_join') {
                if (gameState.players.find(p => p.id === i.user.id)) {
                    return i.reply({ content: 'You have already joined this table.', flags: 64 });
                }
                if (gameState.players.length >= 4) {
                    return i.reply({ content: 'Table is full (Maximum 4 players).', flags: 64 });
                }
                if (db.getBalance(i.user.id, guildId) < bet) {
                    return i.reply({ content: 'Insufficient funds to match the table stake.', flags: 64 });
                }
                if (db.isUserBusy(i.user.id, guildId)) {
                    return i.reply({ content: 'You are currently active in another session.', flags: 64 });
                }

                await i.deferUpdate();

                db.setFishingStatus(i.user.id, guildId, 1);
                db.subtractBalance(i.user.id, guildId, bet);

                gameState.players.push({
                    id: i.user.id,
                    username: i.user.username,
                    insuranceBet: 0,
                    hands: [{ cards: [], bet: bet, status: 'playing', isSplitAce: false }]
                });

                const playerList = gameState.players.map((p, idx) => `\`${idx + 1}.\` ${p.username}`).join('\n');
                lobbyEmbed.setFields({
                    name: `Players Joined (${gameState.players.length}/4)`,
                    value: playerList
                });

                await interaction.editReply({ embeds: [lobbyEmbed] });
            }

            if (i.customId === 'bj_start') {
                if (i.user.id !== userId) {
                    return i.reply({ content: 'Only the table host can deal early.', flags: 64 });
                }
                await i.deferUpdate();
                lobbyCollector.stop('early_start');
            }
        });

        lobbyCollector.on('end', async () => {
            await this.startGame(interaction, gameState);
        });
    },

    async startGame(interaction, gameState) {
        gameState.status = 'playing';

        // Initial Deal
        gameState.dealer.cards.push(gameState.deck.pop(), gameState.deck.pop());
        for (const player of gameState.players) {
            player.hands[0].cards.push(gameState.deck.pop(), gameState.deck.pop());
            if (calculateHand(player.hands[0].cards) === 21) {
                player.hands[0].status = 'blackjack';
            }
        }

        // --- INSURANCE PHASE ---
        if (gameState.dealer.cards[0].rank === 'A') {
            gameState.status = 'insurance';
            for (const player of gameState.players) {
                if (player.hands[0].status === 'blackjack') continue;

                const insuranceCost = Math.floor(player.hands[0].bet / 2);
                if (db.getBalance(player.id, gameState.guildId) >= insuranceCost) {
                    const insEmbed = this.generateGameEmbed(gameState, -1, -1)
                        .setDescription(`**Dealer shows an Ace.**\n<@${player.id}>, purchase Insurance for \`$${insuranceCost.toLocaleString()}\`?`);

                    const insRow = new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId('ins_yes').setLabel('Insurance').setStyle(ButtonStyle.Secondary),
                        new ButtonBuilder().setCustomId('ins_no').setLabel('Decline').setStyle(ButtonStyle.Outline)
                    );

                    await interaction.editReply({ embeds: [insEmbed], components: [insRow] });

                    try {
                        const btn = await gameState.message.awaitMessageComponent({
                            filter: i => i.user.id === player.id && ['ins_yes', 'ins_no'].includes(i.customId),
                            time: 15000
                        });

                        await btn.deferUpdate();

                        if (btn.customId === 'ins_yes') {
                            db.subtractBalance(player.id, gameState.guildId, insuranceCost);
                            player.insuranceBet = insuranceCost;
                        }
                    } catch (e) {
                        /* Timeout - proceed without insurance */
                    }
                }
            }
        }

        // --- DEALER BLACKJACK CHECK ---
        gameState.status = 'playing';
        if (calculateHand(gameState.dealer.cards) === 21) {
            return await this.runDealerTurn(interaction, gameState);
        }

        // --- PLAYER TURNS ---
        for (let pIndex = 0; pIndex < gameState.players.length; pIndex++) {
            const player = gameState.players[pIndex];

            for (let hIndex = 0; hIndex < player.hands.length; hIndex++) {
                const hand = player.hands[hIndex];

                if (hand.status === 'blackjack' || hand.status === 'surrendered') continue;

                if (hand.isSplitAce) {
                    hand.cards.push(gameState.deck.pop());
                    hand.status = 'stood';
                    continue;
                }

                let isHandActive = true;

                while (isHandActive) {
                    const embed = this.generateGameEmbed(gameState, pIndex, hIndex);
                    const row = this.generateActionButtons(hand, player.id, gameState.guildId);

                    await interaction.editReply({ embeds: [embed], components: [row] });

                    try {
                        const btn = await gameState.message.awaitMessageComponent({
                            filter: i => i.user.id === player.id && ['hit', 'stand', 'double', 'split', 'surrender'].includes(i.customId),
                            time: 30000
                        });

                        await btn.deferUpdate();
                        const action = btn.customId;

                        if (action === 'hit') {
                            hand.cards.push(gameState.deck.pop());
                            if (calculateHand(hand.cards) > 21) {
                                hand.status = 'busted';
                                isHandActive = false;
                            }
                        } else if (action === 'stand') {
                            hand.status = 'stood';
                            isHandActive = false;
                        } else if (action === 'double') {
                            db.subtractBalance(player.id, gameState.guildId, hand.bet);
                            hand.bet *= 2;
                            hand.cards.push(gameState.deck.pop());

                            hand.status = calculateHand(hand.cards) > 21 ? 'busted' : 'stood';
                            isHandActive = false;
                        } else if (action === 'split') {
                            db.subtractBalance(player.id, gameState.guildId, hand.bet);

                            const isAces = hand.cards[0].rank === 'A';
                            const newHand = {
                                cards: [hand.cards.pop()],
                                bet: hand.bet,
                                status: 'playing',
                                isSplitAce: isAces
                            };

                            hand.isSplitAce = isAces;
                            player.hands.push(newHand);

                            if (!isAces) hand.cards.push(gameState.deck.pop());
                        } else if (action === 'surrender') {
                            hand.status = 'surrendered';
                            const returnAmount = Math.floor(hand.bet / 2);
                            db.addBalance(player.id, gameState.guildId, returnAmount);
                            isHandActive = false;
                        }

                    } catch (err) {
                        hand.status = 'stood';
                        isHandActive = false;
                    }
                }
            }
        }

        await this.runDealerTurn(interaction, gameState);
    },

    async runDealerTurn(interaction, gameState) {
        gameState.status = 'dealer_turn';

        await interaction.editReply({ embeds: [this.generateGameEmbed(gameState, -1, -1)], components: [] });
        await new Promise(r => setTimeout(r, 1200));

        const allPlayersBustedOrSurrendered = gameState.players.every(p =>
            p.hands.every(h => h.status === 'busted' || h.status === 'surrendered')
        );

        if (!allPlayersBustedOrSurrendered && calculateHand(gameState.dealer.cards) !== 21) {
            while (calculateHand(gameState.dealer.cards) < 17) {
                gameState.dealer.cards.push(gameState.deck.pop());
                await interaction.editReply({ embeds: [this.generateGameEmbed(gameState, -1, -1)] });
                await new Promise(r => setTimeout(r, 1000));
            }
        }

        await this.finalizeGame(interaction, gameState);
    },

    async finalizeGame(interaction, gameState) {
        gameState.status = 'finished';
        const dealerValue = calculateHand(gameState.dealer.cards);
        const dealerBusted = dealerValue > 21;
        const dealerBlackjack = dealerValue === 21 && gameState.dealer.cards.length === 2;

        let summaryLines = [];

        for (const player of gameState.players) {
            let totalProfit = 0;

            if (player.insuranceBet > 0) {
                if (dealerBlackjack) {
                    const insWin = player.insuranceBet * 3;
                    db.addBalance(player.id, gameState.guildId, insWin);
                    totalProfit += (player.insuranceBet * 2);
                    summaryLines.push(`**${player.username}** Insurance payout: \`+$${(player.insuranceBet * 2).toLocaleString()}\``);
                } else {
                    totalProfit -= player.insuranceBet;
                }
            }

            for (let i = 0; i < player.hands.length; i++) {
                const hand = player.hands[i];
                const handValue = calculateHand(hand.cards);
                let winAmount = 0;
                let outcomeLabel = "";

                if (hand.status === 'surrendered') {
                    outcomeLabel = "SURRENDER";
                    totalProfit -= (hand.bet / 2);
                } else if (hand.status === 'busted') {
                    outcomeLabel = "BUST";
                    totalProfit -= hand.bet;
                } else if (hand.status === 'blackjack') {
                    if (dealerBlackjack) {
                        winAmount = hand.bet;
                        outcomeLabel = "PUSH (BJ)";
                    } else {
                        winAmount = Math.floor(hand.bet + (hand.bet * 1.5));
                        outcomeLabel = "BLACKJACK";
                        totalProfit += (winAmount - hand.bet);
                    }
                } else if (dealerBlackjack) {
                    outcomeLabel = "LOSS (Dealer BJ)";
                    totalProfit -= hand.bet;
                } else if (dealerBusted) {
                    winAmount = hand.bet * 2;
                    outcomeLabel = "WIN (Dealer Bust)";
                    totalProfit += hand.bet;
                } else if (handValue > dealerValue) {
                    winAmount = hand.bet * 2;
                    outcomeLabel = "WIN";
                    totalProfit += hand.bet;
                } else if (handValue === dealerValue) {
                    winAmount = hand.bet;
                    outcomeLabel = "PUSH";
                } else {
                    outcomeLabel = "LOSS";
                    totalProfit -= hand.bet;
                }

                if (winAmount > 0) {
                    db.addBalance(player.id, gameState.guildId, winAmount);
                }

                const handTag = player.hands.length > 1 ? ` (Hand ${i + 1})` : '';
                const profitSign = totalProfit >= 0 ? `+$${totalProfit.toLocaleString()}` : `-$${Math.abs(totalProfit).toLocaleString()}`;
                summaryLines.push(`**${player.username}**${handTag}: \`[${outcomeLabel}]\` ${handValue > 21 ? 'Bust' : `Score: ${handValue}`} (${profitSign})`);
            }

            db.setFishingStatus(player.id, gameState.guildId, 0);
            db.trackGamblingStats(player.id, gameState.guildId, totalProfit);
        }

        const embed = this.generateGameEmbed(gameState, -1, -1);
        embed.setColor(summaryLines.some(l => l.includes('WIN') || l.includes('BLACKJACK')) ? '#23A55A' : '#2B2D31');
        embed.addFields({ name: 'Summary', value: summaryLines.join('\n') || 'No outcomes registered.' });

        await interaction.editReply({ embeds: [embed], components: [] });
        activeBlackjackGames.delete(gameState.channelId);
    },

    generateGameEmbed(gameState, activePlayerIndex, activeHandIndex) {
        const dealerValue = calculateHand(gameState.dealer.cards);
        const dealerBlackjack = dealerValue === 21 && gameState.dealer.cards.length === 2;
        const dealerHidden = (gameState.status === 'playing' || gameState.status === 'insurance') && !dealerBlackjack;

        const embed = new EmbedBuilder()
            .setTitle(gameState.status === 'finished' ? 'BLACKJACK — FINAL' : 'BLACKJACK')
            .setColor('#2B2D31')
            .addFields({
                name: `DEALER ${dealerHidden ? '' : `(${dealerValue})`}`,
                value: formatCards(gameState.dealer.cards, dealerHidden)
            });

        for (let pIndex = 0; pIndex < gameState.players.length; pIndex++) {
            const player = gameState.players[pIndex];
            let handLines = [];

            for (let hIndex = 0; hIndex < player.hands.length; hIndex++) {
                const hand = player.hands[hIndex];
                const isActive = (pIndex === activePlayerIndex && hIndex === activeHandIndex);
                const val = calculateHand(hand.cards);

                let statusBadge = '';
                if (hand.status === 'busted') statusBadge = ' `[BUST]`';
                else if (hand.status === 'blackjack') statusBadge = ' `[BLACKJACK]`';
                else if (hand.status === 'stood') statusBadge = ' `[STAND]`';
                else if (hand.status === 'surrendered') statusBadge = ' `[SURRENDER]`';

                const prefix = isActive ? '▶ ' : '';
                handLines.push(`${prefix}${formatCards(hand.cards)} — **${val}** (\`$${hand.bet.toLocaleString()}\`)${statusBadge}`);
            }

            embed.addFields({
                name: player.username.toUpperCase(),
                value: handLines.join('\n'),
                inline: false
            });
        }

        return embed;
    },

    generateActionButtons(hand, userId, guildId) {
        const row = new ActionRowBuilder();

        row.addComponents(
            new ButtonBuilder().setCustomId('hit').setLabel('Hit').setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId('stand').setLabel('Stand').setStyle(ButtonStyle.Danger)
        );

        if (hand.cards.length === 2) {
            if (db.getBalance(userId, guildId) >= hand.bet) {
                row.addComponents(
                    new ButtonBuilder().setCustomId('double').setLabel('Double').setStyle(ButtonStyle.Primary)
                );
            }

            if (hand.cards[0].rank === hand.cards[1].rank && db.getBalance(userId, guildId) >= hand.bet) {
                row.addComponents(
                    new ButtonBuilder().setCustomId('split').setLabel('Split').setStyle(ButtonStyle.Secondary)
                );
            }

            row.addComponents(
                new ButtonBuilder().setCustomId('surrender').setLabel('Surrender').setStyle(ButtonStyle.Secondary)
            );
        }

        return row;
    }
};