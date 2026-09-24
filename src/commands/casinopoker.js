const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');
const crypto = require('node:crypto');
const db = require('../database.js');

const activeCasinoPokerGames = new Map();

// --- CARD & DECK HELPERS (Single 52-Card CSPRNG Deck) ---
const suits = ['♠', '♥', '♦', '♣'];
const ranks = [
    { rank: '2', val: 2 }, { rank: '3', val: 3 }, { rank: '4', val: 4 }, { rank: '5', val: 5 },
    { rank: '6', val: 6 }, { rank: '7', val: 7 }, { rank: '8', val: 8 }, { rank: '9', val: 9 },
    { rank: '10', val: 10 }, { rank: 'J', val: 11 }, { rank: 'Q', val: 12 }, { rank: 'K', val: 13 },
    { rank: 'A', val: 14 }
];

const createDeck = () => {
    let deck = [];
    for (const suit of suits) {
        for (const r of ranks) {
            deck.push({ suit, rank: r.rank, value: r.val });
        }
    }
    for (let i = deck.length - 1; i > 0; i--) {
        const j = crypto.randomInt(0, i + 1);
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
};

const formatCards = (cards) => cards.length > 0 ? cards.map(c => `\`${c.rank}${c.suit}\``).join(' ') : '`[No cards]`';
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// --- 7-CARD POKER EVALUATOR ---
function getCombinations(cards, k) {
    let result = [];
    function helper(start, combo) {
        if (combo.length === k) {
            result.push([...combo]);
            return;
        }
        for (let i = start; i < cards.length; i++) {
            combo.push(cards[i]);
            helper(i + 1, combo);
            combo.pop();
        }
    }
    helper(0, []);
    return result;
}

function evaluate5CardHand(cards) {
    const values = cards.map(c => c.value).sort((a, b) => b - a);
    const cardSuits = cards.map(c => c.suit);
    const isFlush = cardSuits.every(s => s === cardSuits[0]);

    let isStraight = false;
    let straightHigh = 0;

    if (values[0] - values[4] === 4 && new Set(values).size === 5) {
        isStraight = true;
        straightHigh = values[0];
    } else if (values[0] === 14 && values[1] === 5 && values[2] === 4 && values[3] === 3 && values[4] === 2) {
        isStraight = true;
        straightHigh = 5;
    }

    const counts = {};
    for (const v of values) counts[v] = (counts[v] || 0) + 1;

    const countPairs = Object.entries(counts)
        .map(([val, cnt]) => ({ val: Number(val), cnt }))
        .sort((a, b) => b.cnt - a.cnt || b.val - a.val);

    let cat = 1;
    let rankOrder = [];
    let pairVal = 0;

    if (isFlush && isStraight) {
        cat = 9;
        rankOrder = [straightHigh];
    } else if (countPairs[0].cnt === 4) {
        cat = 8;
        rankOrder = [countPairs[0].val, countPairs[1].val];
    } else if (countPairs[0].cnt === 3 && countPairs[1].cnt >= 2) {
        cat = 7;
        rankOrder = [countPairs[0].val, countPairs[1].val];
    } else if (isFlush) {
        cat = 6;
        rankOrder = values;
    } else if (isStraight) {
        cat = 5;
        rankOrder = [straightHigh];
    } else if (countPairs[0].cnt === 3) {
        cat = 4;
        rankOrder = [countPairs[0].val, ...countPairs.filter(x => x.cnt === 1).map(x => x.val)];
    } else if (countPairs[0].cnt === 2 && countPairs[1].cnt === 2) {
        cat = 3;
        rankOrder = [countPairs[0].val, countPairs[1].val, countPairs[2].val];
        pairVal = countPairs[0].val;
    } else if (countPairs[0].cnt === 2) {
        cat = 2;
        rankOrder = [countPairs[0].val, ...countPairs.filter(x => x.cnt === 1).map(x => x.val)];
        pairVal = countPairs[0].val;
    } else {
        cat = 1;
        rankOrder = values;
    }

    let score = cat * 100000000;
    for (let i = 0; i < 5; i++) {
        const val = rankOrder[i] || 0;
        score += val * Math.pow(15, 4 - i);
    }

    const categoryNames = [
        "", "High Card", "Pair", "Two Pair", "Three of a Kind",
        "Straight", "Flush", "Full House", "Four of a Kind", "Straight Flush"
    ];

    return { cat, pairVal, score, category: categoryNames[cat] };
}

function evaluate7CardHand(cards) {
    const combos = getCombinations(cards, 5);
    let best = { cat: 1, pairVal: 0, score: -1, category: "High Card" };
    for (const combo of combos) {
        const evalRes = evaluate5CardHand(combo);
        if (evalRes.score > best.score) {
            best = evalRes;
        }
    }
    return best;
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('casinopoker')
        .setDescription('Casino Texas Hold\'em vs Dealer (1-4 players).')
        .addIntegerOption(option =>
            option.setName('ante')
                .setDescription('Ante wager amount')
                .setRequired(true)
                .setMinValue(1)),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guildId;
        const channelId = interaction.channelId;
        const ante = interaction.options.getInteger('ante');

        if (activeCasinoPokerGames.has(channelId)) {
            return interaction.reply({ content: 'A Casino Poker game is currently active in this channel.', flags: 64 });
        }

        const balance = db.getBalance(userId, guildId);
        if (balance < ante * 3) {
            return interaction.reply({ content: `You need at least \`$${(ante * 3).toLocaleString()}\` to cover Ante + Call bet (2x Ante).`, flags: 64 });
        }

        if (db.isUserBusy(userId, guildId)) {
            return interaction.reply({ content: 'You are currently active in another session.', flags: 64 });
        }

        const gameState = {
            channelId,
            guildId,
            hostId: userId,
            deck: createDeck(),
            communityCards: [],
            dealer: { cards: [] },
            players: [
                {
                    id: userId,
                    username: interaction.user.username,
                    ante: ante,
                    callBet: 0,
                    cards: [],
                    status: 'deciding' // 'deciding', 'called', 'folded'
                }
            ],
            message: null
        };

        activeCasinoPokerGames.set(channelId, gameState);
        db.setFishingStatus(userId, guildId, 1);
        db.subtractBalance(userId, guildId, ante);

        const lobbyEmbed = new EmbedBuilder()
            .setTitle('CASINO HOLD\'EM TABLE')
            .setColor('#2B2D31')
            .setDescription(`**Host:** ${interaction.user.username}\n**Ante:** \`$${ante.toLocaleString()}\` | **Call Cost:** \`$${(ante * 2).toLocaleString()}\`\n\nWaiting for players...`)
            .addFields({
                name: 'Players Joined (1/4)',
                value: `\`1.\` ${interaction.user.username}`
            });

        const joinRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('cp_join').setLabel('Join Table').setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('cp_start').setLabel('Deal Cards').setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId('cp_cancel').setLabel('Cancel Game').setStyle(ButtonStyle.Danger)
        );

        const responseMessage = await interaction.reply({ embeds: [lobbyEmbed], components: [joinRow], fetchReply: true });
        gameState.message = responseMessage;

        const lobbyCollector = responseMessage.createMessageComponentCollector({ time: 25000 });

        lobbyCollector.on('collect', async i => {
            if (i.customId === 'cp_join') {
                if (gameState.players.find(p => p.id === i.user.id)) {
                    return i.reply({ content: 'You have already joined this table.', flags: 64 });
                }
                if (gameState.players.length >= 4) {
                    return i.reply({ content: 'Table is full (Maximum 4 players).', flags: 64 });
                }
                if (db.getBalance(i.user.id, guildId) < ante * 3) {
                    return i.reply({ content: `You need at least \`$${(ante * 3).toLocaleString()}\` to join.`, flags: 64 });
                }
                if (db.isUserBusy(i.user.id, guildId)) {
                    return i.reply({ content: 'You are currently active in another session.', flags: 64 });
                }

                await i.deferUpdate();

                db.setFishingStatus(i.user.id, guildId, 1);
                db.subtractBalance(i.user.id, guildId, ante);

                gameState.players.push({
                    id: i.user.id,
                    username: i.user.username,
                    ante: ante,
                    callBet: 0,
                    cards: [],
                    status: 'deciding'
                });

                const playerList = gameState.players.map((p, idx) => `\`${idx + 1}.\` ${p.username}`).join('\n');
                lobbyEmbed.setFields({
                    name: `Players Joined (${gameState.players.length}/4)`,
                    value: playerList
                });

                await interaction.editReply({ embeds: [lobbyEmbed] });
            }

            if (i.customId === 'cp_start') {
                if (i.user.id !== userId) {
                    return i.reply({ content: 'Only the host can deal early.', flags: 64 });
                }
                await i.deferUpdate();
                lobbyCollector.stop('host_started');
            }

            if (i.customId === 'cp_cancel') {
                if (i.user.id !== userId) {
                    return i.reply({ content: 'Only the host can cancel the game.', flags: 64 });
                }
                await i.deferUpdate();
                lobbyCollector.stop('host_canceled');
            }
        });

        lobbyCollector.on('end', async (_, reason) => {
            if (reason === 'host_canceled') {
                for (const p of gameState.players) {
                    db.addBalance(p.id, guildId, ante);
                    db.setFishingStatus(p.id, guildId, 0);
                }
                activeCasinoPokerGames.delete(channelId);
                return interaction.editReply({
                    embeds: [
                        new EmbedBuilder()
                            .setTitle('CASINO HOLD\'EM — CANCELED')
                            .setColor('#2B2D31')
                            .setDescription('Table canceled by host. All wagers refunded.')
                    ],
                    components: []
                });
            }

            await this.startGame(interaction, gameState);
        });
    },

    async startGame(interaction, gameState) {
        // Deal 2 hole cards 1-by-1
        for (let round = 0; round < 2; round++) {
            for (const p of gameState.players) {
                p.cards.push(gameState.deck.pop());
            }
            gameState.dealer.cards.push(gameState.deck.pop());
        }

        // Deal 3 Flop cards
        for (let c = 0; c < 3; c++) {
            gameState.communityCards.push(gameState.deck.pop());
            const dealEmbed = new EmbedBuilder()
                .setTitle('CASINO HOLD\'EM — DEALING FLOP')
                .setColor('#2B2D31')
                .addFields(
                    { name: 'BOARD', value: formatCards(gameState.communityCards) },
                    { name: 'DEALER', value: '`??` `??`' }
                );
            await interaction.editReply({ embeds: [dealEmbed], components: [] });
            await sleep(700);
        }

        // --- SIMULTANEOUS DECISION PHASE ---
        const callCost = gameState.players[0].ante * 2;
        const generateDecisionEmbed = () => {
            const statusList = gameState.players.map(p => {
                let badge = '⏳ `[DECIDING...]`';
                if (p.status === 'called') badge = '✅ `[CALLED]`';
                if (p.status === 'folded') badge = '❌ `[FOLDED]`';
                return `**${p.username}**: ${badge}`;
            }).join('\n');

            return new EmbedBuilder()
                .setTitle('CASINO HOLD\'EM — FLOP DECISIONS')
                .setColor('#2B2D31')
                .setDescription('View your cards privately and make your choice before the timer expires.')
                .addFields(
                    { name: 'COMMUNITY BOARD (Flop)', value: formatCards(gameState.communityCards) },
                    { name: 'DEALER', value: '`??` `??`', inline: true },
                    { name: 'CALL COST', value: `\`$${callCost.toLocaleString()}\``, inline: true },
                    { name: 'PLAYER STATUS', value: statusList, inline: false }
                );
        };

        const decisionRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('cp_cards').setLabel('👁️ My Cards').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('cp_call').setLabel(`Call ($${callCost.toLocaleString()})`).setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId('cp_fold').setLabel('Fold').setStyle(ButtonStyle.Danger)
        );

        await interaction.editReply({ embeds: [generateDecisionEmbed()], components: [decisionRow] });

        const decisionCollector = gameState.message.createMessageComponentCollector({
            filter: i => ['cp_cards', 'cp_call', 'cp_fold'].includes(i.customId),
            time: 25000
        });

        await new Promise(resolve => {
            decisionCollector.on('collect', async i => {
                const player = gameState.players.find(p => p.id === i.user.id);
                if (!player) {
                    return i.reply({ content: 'You are not sitting at this table.', flags: 64 });
                }

                if (i.customId === 'cp_cards') {
                    return i.reply({ content: `Your Hole Cards: ${formatCards(player.cards)}`, flags: 64 });
                }

                if (player.status !== 'deciding') {
                    return i.reply({ content: 'You have already locked in your decision for this hand.', flags: 64 });
                }

                if (i.customId === 'cp_call') {
                    db.subtractBalance(player.id, gameState.guildId, callCost);
                    player.callBet = callCost;
                    player.status = 'called';
                    await i.reply({ content: `You called \`$${callCost.toLocaleString()}\`!`, flags: 64 });
                } else if (i.customId === 'cp_fold') {
                    player.status = 'folded';
                    await i.reply({ content: 'You folded your hand.', flags: 64 });
                }

                await interaction.editReply({ embeds: [generateDecisionEmbed()] });

                // Check if all players have decided
                const allDone = gameState.players.every(p => p.status !== 'deciding');
                if (allDone) {
                    decisionCollector.stop('all_decided');
                }
            });

            decisionCollector.on('end', () => {
                // Auto-fold players who timed out
                for (const p of gameState.players) {
                    if (p.status === 'deciding') p.status = 'folded';
                }
                resolve();
            });
        });

        // --- DEAL TURN & RIVER (Card-by-card runout) ---
        for (const streetName of ['TURN', 'RIVER']) {
            gameState.communityCards.push(gameState.deck.pop());
            const runoutEmbed = new EmbedBuilder()
                .setTitle(`CASINO HOLD'EM — DEALING ${streetName}`)
                .setColor('#2B2D31')
                .addFields(
                    { name: 'BOARD', value: formatCards(gameState.communityCards) },
                    { name: 'DEALER', value: '`??` `??`' }
                );
            await interaction.editReply({ embeds: [runoutEmbed], components: [] });
            await sleep(700);
        }

        await this.showdown(interaction, gameState);
    },

    async showdown(interaction, gameState) {
        const dealerBest = evaluate7CardHand([...gameState.dealer.cards, ...gameState.communityCards]);
        
        // Qualification Check: Pair of 4s or higher
        const dealerQualifies = dealerBest.cat > 2 || (dealerBest.cat === 2 && dealerBest.pairVal >= 4);

        let summaryLines = [];

        for (const player of gameState.players) {
            let profit = 0;

            if (player.status === 'folded') {
                profit = -player.ante;
                summaryLines.push(`**${player.username}**: \`[FOLDED]\` (-$${player.ante.toLocaleString()})`);
            } else {
                const playerBest = evaluate7CardHand([...player.cards, ...gameState.communityCards]);

                if (!dealerQualifies) {
                    const winAmount = (player.ante * 2) + player.callBet;
                    db.addBalance(player.id, gameState.guildId, winAmount);
                    profit = player.ante;
                    summaryLines.push(`**${player.username}**: \`[WIN — Dealer No Qualify (${playerBest.category})]\` (+$${profit.toLocaleString()})`);
                } else if (playerBest.score > dealerBest.score) {
                    const winAmount = (player.ante * 2) + (player.callBet * 2);
                    db.addBalance(player.id, gameState.guildId, winAmount);
                    profit = player.ante + player.callBet;
                    summaryLines.push(`**${player.username}**: \`[WIN — ${playerBest.category}]\` (+$${profit.toLocaleString()})`);
                } else if (playerBest.score === dealerBest.score) {
                    const pushAmount = player.ante + player.callBet;
                    db.addBalance(player.id, gameState.guildId, pushAmount);
                    summaryLines.push(`**${player.username}**: \`[PUSH — ${playerBest.category}]\` ($0)`);
                } else {
                    profit = -(player.ante + player.callBet);
                    summaryLines.push(`**${player.username}**: \`[LOSS — ${playerBest.category}]\` (-$${Math.abs(profit).toLocaleString()})`);
                }
            }

            db.setFishingStatus(player.id, gameState.guildId, 0);
            db.trackGamblingStats(player.id, gameState.guildId, profit);
        }

        const dealerStatusMsg = dealerQualifies ? dealerBest.category : `Did Not Qualify (${dealerBest.category})`;

        const embed = new EmbedBuilder()
            .setTitle('CASINO HOLD\'EM — SHOWDOWN')
            .setColor('#2B2D31')
            .addFields(
                { name: 'COMMUNITY BOARD', value: formatCards(gameState.communityCards) },
                { name: `DEALER HAND (${dealerStatusMsg})`, value: formatCards(gameState.dealer.cards) },
                { name: 'RESULTS', value: summaryLines.join('\n') }
            );

        await interaction.editReply({ embeds: [embed], components: [] });
        activeCasinoPokerGames.delete(gameState.channelId);
    }
};