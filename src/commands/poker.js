const { 
    SlashCommandBuilder, 
    ActionRowBuilder, 
    ButtonBuilder, 
    ButtonStyle, 
    EmbedBuilder 
} = require('discord.js');
const crypto = require('node:crypto');
const db = require('../database.js');

const activePokerGames = new Map();

// --- CARD & DECK HELPERS ---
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
    } else if (countPairs[0].cnt === 2) {
        cat = 2;
        rankOrder = [countPairs[0].val, ...countPairs.filter(x => x.cnt === 1).map(x => x.val)];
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

    return { score, category: categoryNames[cat] };
}

function evaluate7CardHand(cards) {
    const combos = getCombinations(cards, 5);
    let best = { score: -1, category: "High Card" };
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
        .setName('poker')
        .setDescription('Classic Texas Hold\'em PvP table (2-6 players).')
        .addIntegerOption(option =>
            option.setName('buyin')
                .setDescription('Fixed buy-in amount for starting chip stack')
                .setRequired(true)
                .setMinValue(10)),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guildId;
        const channelId = interaction.channelId;
        const buyin = interaction.options.getInteger('buyin');

        if (activePokerGames.has(channelId)) {
            return interaction.reply({ content: 'A Poker table is currently active in this channel.', flags: 64 });
        }

        const balance = db.getBalance(userId, guildId);
        if (balance < buyin) {
            return interaction.reply({ content: `Insufficient funds. Your balance is \`$${balance.toLocaleString()}\`.`, flags: 64 });
        }

        if (db.isUserBusy(userId, guildId)) {
            return interaction.reply({ content: 'You are currently active in another session.', flags: 64 });
        }

        const sbAmount = Math.max(1, Math.floor(buyin * 0.02));
        const bbAmount = sbAmount * 2;

        const gameState = {
            channelId,
            guildId,
            hostId: userId,
            buyin,
            sbAmount,
            bbAmount,
            dealerIndex: 0,
            deck: createDeck(),
            communityCards: [],
            pot: 0,
            currentHighBet: 0,
            players: [
                {
                    id: userId,
                    username: interaction.user.username,
                    cards: [],
                    stack: buyin,
                    currentBet: 0,
                    totalInvested: 0,
                    status: 'active',
                    position: ''
                }
            ],
            message: null
        };

        activePokerGames.set(channelId, gameState);
        db.setFishingStatus(userId, guildId, 1);
        db.subtractBalance(userId, guildId, buyin);

        const lobbyEmbed = new EmbedBuilder()
            .setTitle('TEXAS HOLD\'EM PVP TABLE')
            .setColor('#2B2D31')
            .setDescription(`**Host:** ${interaction.user.username}\n**Buy-in Stack:** \`$${buyin.toLocaleString()}\` per player\n**Blinds:** \`$${sbAmount}/$${bbAmount}\`\n\nWaiting for players... (2-6 required)`)
            .addFields({
                name: 'Players Joined (1/6)',
                value: `\`1.\` ${interaction.user.username}`
            });

        const joinRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('pk_join').setLabel('Join Table').setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('pk_start').setLabel('Start Game').setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId('pk_cancel').setLabel('Cancel Game').setStyle(ButtonStyle.Danger)
        );

        const responseMessage = await interaction.reply({ embeds: [lobbyEmbed], components: [joinRow], fetchReply: true });
        gameState.message = responseMessage;

        const lobbyCollector = responseMessage.createMessageComponentCollector({ time: 35000 });

        lobbyCollector.on('collect', async i => {
            if (i.customId === 'pk_join') {
                if (gameState.players.find(p => p.id === i.user.id)) {
                    return i.reply({ content: 'You have already joined this table.', flags: 64 });
                }
                if (gameState.players.length >= 6) {
                    return i.reply({ content: 'Table is full (Maximum 6 players).', flags: 64 });
                }
                if (db.getBalance(i.user.id, guildId) < buyin) {
                    return i.reply({ content: `Insufficient funds. You need \`$${buyin.toLocaleString()}\` to join.`, flags: 64 });
                }
                if (db.isUserBusy(i.user.id, guildId)) {
                    return i.reply({ content: 'You are currently active in another session.', flags: 64 });
                }

                await i.deferUpdate();

                db.setFishingStatus(i.user.id, guildId, 1);
                db.subtractBalance(i.user.id, guildId, buyin);

                gameState.players.push({
                    id: i.user.id,
                    username: i.user.username,
                    cards: [],
                    stack: buyin,
                    currentBet: 0,
                    totalInvested: 0,
                    status: 'active',
                    position: ''
                });

                const playerList = gameState.players.map((p, idx) => `\`${idx + 1}.\` ${p.username}`).join('\n');
                lobbyEmbed.setFields({
                    name: `Players Joined (${gameState.players.length}/6)`,
                    value: playerList
                });

                await interaction.editReply({ embeds: [lobbyEmbed] });
            }

            if (i.customId === 'pk_start') {
                if (i.user.id !== userId) {
                    return i.reply({ content: 'Only the host can start early.', flags: 64 });
                }
                if (gameState.players.length < 2) {
                    return i.reply({ content: 'At least 2 players are required to start.', flags: 64 });
                }
                await i.deferUpdate();
                lobbyCollector.stop('host_started');
            }

            if (i.customId === 'pk_cancel') {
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
                    db.addBalance(p.id, guildId, buyin);
                    db.setFishingStatus(p.id, guildId, 0);
                }
                activePokerGames.delete(channelId);
                return interaction.editReply({
                    embeds: [
                        new EmbedBuilder()
                            .setTitle('TEXAS HOLD\'EM PVP — CANCELED')
                            .setColor('#2B2D31')
                            .setDescription('Table canceled by host. All buy-ins refunded.')
                    ],
                    components: []
                });
            }

            if (gameState.players.length < 2) {
                for (const p of gameState.players) {
                    db.addBalance(p.id, guildId, buyin);
                    db.setFishingStatus(p.id, guildId, 0);
                }
                activePokerGames.delete(channelId);
                return interaction.editReply({
                    embeds: [
                        new EmbedBuilder()
                            .setTitle('TEXAS HOLD\'EM PVP TABLE')
                            .setColor('#2B2D31')
                            .setDescription('Game canceled: Not enough players joined.')
                    ],
                    components: []
                });
            }

            await this.runGame(interaction, gameState);
        });
    },

    async runGame(interaction, gameState) {
        const numPlayers = gameState.players.length;

        // Pick a random Dealer button to start
        gameState.dealerIndex = crypto.randomInt(0, numPlayers);

        // --- DETERMINE POSITIONS & POST BLINDS ---
        let sbIndex, bbIndex;
        if (numPlayers === 2) {
            // Heads-Up: Dealer is Small Blind, other player is Big Blind
            sbIndex = gameState.dealerIndex;
            bbIndex = (gameState.dealerIndex + 1) % numPlayers;
        } else {
            // 3+ Players: SB is left of Dealer, BB is left of SB
            sbIndex = (gameState.dealerIndex + 1) % numPlayers;
            bbIndex = (gameState.dealerIndex + 2) % numPlayers;
        }

        // Assign Position Badges
        gameState.players.forEach((p, idx) => {
            if (idx === gameState.dealerIndex) p.position = ' [BTN]';
            else if (idx === sbIndex) p.position = ' [SB]';
            else if (idx === bbIndex) p.position = ' [BB]';
            else p.position = '';
        });

        // Deal 2 hole cards to each player
        for (let round = 0; round < 2; round++) {
            for (const p of gameState.players) {
                p.cards.push(gameState.deck.pop());
            }
        }

        // --- POST SMALL BLIND ---
        const sbPlayer = gameState.players[sbIndex];
        const actualSB = Math.min(gameState.sbAmount, sbPlayer.stack);
        sbPlayer.stack -= actualSB;
        sbPlayer.currentBet = actualSB;
        sbPlayer.totalInvested += actualSB;
        gameState.pot += actualSB;
        if (sbPlayer.stack === 0) sbPlayer.status = 'allin';

        // --- POST BIG BLIND ---
        const bbPlayer = gameState.players[bbIndex];
        const actualBB = Math.min(gameState.bbAmount, bbPlayer.stack);
        bbPlayer.stack -= actualBB;
        bbPlayer.currentBet = actualBB;
        bbPlayer.totalInvested += actualBB;
        gameState.pot += actualBB;
        if (bbPlayer.stack === 0) bbPlayer.status = 'allin';

        gameState.currentHighBet = actualBB;

        const streets = [
            { name: 'PRE-FLOP', count: 0 },
            { name: 'FLOP', count: 3 },
            { name: 'TURN', count: 1 },
            { name: 'RIVER', count: 1 }
        ];

        for (let sIdx = 0; sIdx < streets.length; sIdx++) {
            const street = streets[sIdx];
            const activeOrAllin = gameState.players.filter(p => p.status !== 'folded');
            if (activeOrAllin.length <= 1) break;

            if (street.count > 0) {
                for (let c = 0; c < street.count; c++) {
                    gameState.communityCards.push(gameState.deck.pop());
                    const dealEmbed = new EmbedBuilder()
                        .setTitle(`TEXAS HOLD'EM PVP — DEALING ${street.name}`)
                        .setColor('#2B2D31')
                        .addFields(
                            { name: 'COMMUNITY BOARD', value: formatCards(gameState.communityCards) },
                            { name: 'POT', value: `\`$${gameState.pot.toLocaleString()}\`` }
                        );
                    await interaction.editReply({ embeds: [dealEmbed], components: [] });
                    await sleep(700);
                }

                // Reset street bets for post-flop streets
                gameState.currentHighBet = 0;
                for (const p of gameState.players) {
                    p.currentBet = 0;
                }
            }

            // Determine starting player for this street
            let startPIndex;
            if (sIdx === 0) {
                // Pre-flop: Action starts after BB (UTG) or SB in heads-up
                startPIndex = numPlayers === 2 ? sbIndex : (bbIndex + 1) % numPlayers;
            } else {
                // Post-flop: Action starts at SB / first active player left of Dealer
                startPIndex = (gameState.dealerIndex + 1) % numPlayers;
            }

            const continues = await this.runBettingRound(interaction, gameState, street.name, startPIndex);
            if (!continues) break;
        }

        await this.showdown(interaction, gameState);
    },

    async runBettingRound(interaction, gameState, streetName, startPIndex) {
        let hasActed = new Set();
        let pIndex = startPIndex;
        const stepIncrement = gameState.bbAmount;

        while (true) {
            const nonFolded = gameState.players.filter(p => p.status !== 'folded');
            if (nonFolded.length <= 1) return false;

            const activePlayers = gameState.players.filter(p => p.status === 'active');
            if (activePlayers.length === 0) return true;

            const allMatched = activePlayers.every(p => p.currentBet === gameState.currentHighBet);
            if (hasActed.size >= activePlayers.length && allMatched) {
                return true;
            }

            const player = gameState.players[pIndex];

            if (player.status !== 'active') {
                pIndex = (pIndex + 1) % gameState.players.length;
                continue;
            }

            const callAmount = gameState.currentHighBet - player.currentBet;
            const actualCall = Math.min(callAmount, player.stack);

            // Standard No-Limit Poker: Max bet target is full remaining stack + current bet on table
            const maxBetTarget = player.currentBet + player.stack;

            const minBetTarget = gameState.currentHighBet === 0 
                ? Math.min(stepIncrement, maxBetTarget)
                : Math.min(gameState.currentHighBet + stepIncrement, maxBetTarget);

            let stagedBet = Math.min(Math.max(minBetTarget, player.currentBet + actualCall), maxBetTarget);

            await new Promise((resolve) => {
                const renderTurnScreen = async () => {
                    const embed = this.generateBoardEmbed(gameState, streetName, player, stagedBet);
                    const modifierRow = new ActionRowBuilder();

                    const canRaiseMore = player.stack > actualCall && stagedBet < maxBetTarget;
                    const canRaiseLess = stagedBet > minBetTarget;

                    if (player.stack > actualCall) {
                        modifierRow.addComponents(
                            new ButtonBuilder()
                                .setCustomId('pk_less')
                                .setLabel(`➖ Bet Less (-$${stepIncrement.toLocaleString()})`)
                                .setStyle(ButtonStyle.Secondary)
                                .setDisabled(!canRaiseLess),
                            new ButtonBuilder()
                                .setCustomId('pk_more')
                                .setLabel(`➕ Bet More (+$${stepIncrement.toLocaleString()})`)
                                .setStyle(ButtonStyle.Secondary)
                                .setDisabled(!canRaiseMore),
                            new ButtonBuilder()
                                .setCustomId('pk_allin_stage')
                                .setLabel(`🚀 MAX / ALL-IN ($${maxBetTarget.toLocaleString()})`)
                                .setStyle(ButtonStyle.Danger)
                                .setDisabled(stagedBet === maxBetTarget)
                        );
                    }

                    const actionRow = new ActionRowBuilder();

                    if (player.stack > actualCall) {
                        const actionLabel = gameState.currentHighBet === 0 
                            ? `✅ Bet $${stagedBet.toLocaleString()}` 
                            : `✅ Raise to $${stagedBet.toLocaleString()}`;
                        
                        actionRow.addComponents(
                            new ButtonBuilder().setCustomId('pk_confirm_bet').setLabel(actionLabel).setStyle(ButtonStyle.Success)
                        );
                    }

                    if (callAmount === 0) {
                        actionRow.addComponents(
                            new ButtonBuilder().setCustomId('pk_check').setLabel('Check').setStyle(ButtonStyle.Primary)
                        );
                    } else {
                        const callLabel = player.stack <= callAmount 
                            ? `Call All-In ($${actualCall.toLocaleString()})` 
                            : `Call ($${actualCall.toLocaleString()})`;
                        actionRow.addComponents(
                            new ButtonBuilder().setCustomId('pk_call').setLabel(callLabel).setStyle(ButtonStyle.Success)
                        );
                    }

                    actionRow.addComponents(
                        new ButtonBuilder().setCustomId('pk_fold').setLabel('Fold').setStyle(ButtonStyle.Danger),
                        new ButtonBuilder().setCustomId('pk_cards').setLabel('👁️ View Hole Cards').setStyle(ButtonStyle.Secondary)
                    );

                    const components = modifierRow.components.length > 0 ? [modifierRow, actionRow] : [actionRow];
                    await interaction.editReply({ embeds: [embed], components }).catch(() => {});
                };

                renderTurnScreen();

                const collector = gameState.message.createMessageComponentCollector({ time: 35000 });

                collector.on('collect', async (btn) => {
                    try {
                        if (btn.customId === 'pk_cards') {
                            const seatedPlayer = gameState.players.find(p => p.id === btn.user.id);
                            if (!seatedPlayer) {
                                return await btn.reply({ content: 'You are not sitting at this table.', flags: 64 });
                            }
                            return await btn.reply({ content: `Your Hole Cards: ${formatCards(seatedPlayer.cards)}`, flags: 64 });
                        }

                        if (btn.user.id !== player.id) {
                            return await btn.reply({ content: 'It is not your turn to act.', flags: 64 });
                        }

                        await btn.deferUpdate();

                        if (btn.customId === 'pk_more') {
                            stagedBet = Math.min(stagedBet + stepIncrement, maxBetTarget);
                            return renderTurnScreen();
                        } 
                        if (btn.customId === 'pk_less') {
                            stagedBet = Math.max(stagedBet - stepIncrement, minBetTarget);
                            return renderTurnScreen();
                        } 
                        if (btn.customId === 'pk_allin_stage') {
                            stagedBet = maxBetTarget;
                            return renderTurnScreen();
                        }

                        if (btn.customId === 'pk_confirm_bet') {
                            const chipsAdded = stagedBet - player.currentBet;
                            player.stack -= chipsAdded;
                            player.currentBet = stagedBet;
                            player.totalInvested += chipsAdded;
                            gameState.pot += chipsAdded;

                            const raiseDiff = stagedBet - gameState.currentHighBet;
                            if (raiseDiff > 0) {
                                gameState.currentHighBet = stagedBet;
                                hasActed.clear();
                            }

                            if (player.stack === 0) player.status = 'allin';
                            hasActed.add(player.id);
                            collector.stop('acted');
                        } 
                        else if (btn.customId === 'pk_check') {
                            hasActed.add(player.id);
                            collector.stop('acted');
                        } 
                        else if (btn.customId === 'pk_call') {
                            player.stack -= actualCall;
                            player.currentBet += actualCall;
                            player.totalInvested += actualCall;
                            gameState.pot += actualCall;

                            if (player.stack === 0) player.status = 'allin';
                            hasActed.add(player.id);
                            collector.stop('acted');
                        } 
                        else if (btn.customId === 'pk_fold') {
                            player.status = 'folded';
                            collector.stop('acted');
                        }
                    } catch (err) {
                        console.error('Error in poker collector:', err);
                    }
                });

                collector.on('end', (_, reason) => {
                    if (reason !== 'acted') {
                        player.status = 'folded';
                    }
                    resolve();
                });
            });

            pIndex = (pIndex + 1) % gameState.players.length;
        }
    },

    async showdown(interaction, gameState) {
        const nonFolded = gameState.players.filter(p => p.status !== 'folded');
        let summaryLines = [];

        if (nonFolded.length === 1) {
            const winner = nonFolded[0];
            const totalPayout = gameState.pot + winner.stack;
            db.addBalance(winner.id, gameState.guildId, totalPayout);

            summaryLines.push(`**${winner.username}**${winner.position} wins \`$${gameState.pot.toLocaleString()}\` (Everyone else folded).`);
            
            for (const p of gameState.players) {
                if (p.id !== winner.id && p.stack > 0) {
                    db.addBalance(p.id, gameState.guildId, p.stack);
                }
                const profit = p.id === winner.id ? (gameState.pot - p.totalInvested) : -p.totalInvested;
                db.setFishingStatus(p.id, gameState.guildId, 0);
                db.trackGamblingStats(p.id, gameState.guildId, profit);
            }
        } else {
            // Evaluate hand strength for all non-folded players
            for (const p of gameState.players) {
                if (p.status !== 'folded') {
                    p.eval = evaluate7CardHand([...p.cards, ...gameState.communityCards]);
                }
                p.payout = 0;
                p.contributed = p.totalInvested;
            }

            // --- STANDARD POKER SIDE-POT RESOLUTION ---
            while (true) {
                const activeContributors = gameState.players.filter(p => p.status !== 'folded' && p.contributed > 0);
                
                if (activeContributors.length === 0) {
                    // Refund remaining uncalled contributions (if any)
                    for (const p of gameState.players) {
                        if (p.contributed > 0) {
                            p.payout += p.contributed;
                            p.contributed = 0;
                        }
                    }
                    break;
                }

                const minContrib = Math.min(...activeContributors.map(p => p.contributed));

                let subPot = 0;
                for (const p of gameState.players) {
                    if (p.contributed > 0) {
                        const take = Math.min(p.contributed, minContrib);
                        subPot += take;
                        p.contributed -= take;
                    }
                }

                let bestScore = -1;
                let subPotWinners = [];

                for (const p of activeContributors) {
                    if (p.eval.score > bestScore) {
                        bestScore = p.eval.score;
                        subPotWinners = [p];
                    } else if (p.eval.score === bestScore) {
                        subPotWinners.push(p);
                    }
                }

                const share = Math.floor(subPot / subPotWinners.length);
                let remainder = subPot % subPotWinners.length;

                for (const winner of subPotWinners) {
                    winner.payout += share;
                    if (remainder > 0) {
                        winner.payout += 1;
                        remainder--;
                    }
                }
            }

            // Apply payouts and record stats
            for (const p of gameState.players) {
                const totalReturn = p.payout + p.stack;
                db.addBalance(p.id, gameState.guildId, totalReturn);

                const profit = p.payout - p.totalInvested;
                const profitSign = profit >= 0 ? `+$${profit.toLocaleString()}` : `-$${Math.abs(profit).toLocaleString()}`;

                let statusText = '';
                if (p.status === 'folded') {
                    statusText = '`[FOLDED]`';
                } else if (p.payout > p.totalInvested) {
                    statusText = `\`[WINNER — ${p.eval.category}]\` ${formatCards(p.cards)}`;
                } else {
                    statusText = `\`[${p.eval.category}]\` ${formatCards(p.cards)}`;
                }

                summaryLines.push(`**${p.username}**${p.position}: ${statusText} (${profitSign})`);

                db.setFishingStatus(p.id, gameState.guildId, 0);
                db.trackGamblingStats(p.id, gameState.guildId, profit);
            }
        }

        const embed = new EmbedBuilder()
            .setTitle('TEXAS HOLD\'EM PVP — SHOWDOWN')
            .setColor('#2B2D31')
            .addFields(
                { name: 'COMMUNITY BOARD', value: formatCards(gameState.communityCards) },
                { name: `TOTAL POT: $${gameState.pot.toLocaleString()}`, value: summaryLines.join('\n') }
            );

        await interaction.editReply({ embeds: [embed], components: [] });
        activePokerGames.delete(gameState.channelId);
    },

    generateBoardEmbed(gameState, streetName, activePlayer, stagedBet = 0) {
        const playerList = gameState.players.map(p => {
            const isTurn = p.id === activePlayer.id ? '▶ ' : '';
            let stateBadge = `Stack: \`$${p.stack.toLocaleString()}\` | Bet: \`$${p.currentBet.toLocaleString()}\``;
            if (p.status === 'folded') stateBadge = '`[FOLDED]`';
            if (p.status === 'allin') stateBadge = '`[ALL-IN]`';

            return `${isTurn}**${p.username}**\`${p.position}\`: ${stateBadge}`;
        }).join('\n');

        const embed = new EmbedBuilder()
            .setTitle(`TEXAS HOLD\'EM PVP — ${streetName}`)
            .setColor('#2B2D31')
            .addFields(
                { name: 'COMMUNITY BOARD', value: formatCards(gameState.communityCards) },
                { name: 'POT', value: `\`$${gameState.pot.toLocaleString()}\``, inline: true },
                { name: 'CURRENT CALL', value: `\`$${gameState.currentHighBet.toLocaleString()}\``, inline: true },
                { name: 'PLAYERS', value: playerList, inline: false }
            );

        if (stagedBet > 0) {
            embed.addFields({
                name: 'ACTION REQUIRED',
                value: `<@${activePlayer.id}>, adjust your bet amount below using the buttons, then confirm.`
            });
        } else {
            embed.addFields({
                name: 'ACTION REQUIRED',
                value: `<@${activePlayer.id}>, choose your action below.`
            });
        }

        return embed;
    }
};