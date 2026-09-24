const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');
const crypto = require('node:crypto');
const db = require('../database.js');

const activeRouletteGames = new Map();

// European Roulette Wheel Numbers (37 slots: 0 to 36)
const RED_NUMBERS = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];

const getNumberDetails = (num) => {
    if (num === 0) return { number: 0, color: '🟢 Green', colorEmoji: '🟢' };
    const isRed = RED_NUMBERS.includes(num);
    return {
        number: num,
        color: isRed ? '🔴 Red' : '⚫ Black',
        colorEmoji: isRed ? '🔴' : '⚫'
    };
};

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

module.exports = {
    data: new SlashCommandBuilder()
        .setName('roulette')
        .setDescription('European Roulette Table (1-6 players). Place bets on Red/Black, Even/Odd, or Numbers!')
        .addIntegerOption(option =>
            option.setName('bet')
                .setDescription('Base wager amount')
                .setRequired(true)
                .setMinValue(1)),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guildId;
        const channelId = interaction.channelId;
        const bet = interaction.options.getInteger('bet');

        if (activeRouletteGames.has(channelId)) {
            return interaction.reply({ content: 'A Roulette game is currently active in this channel.', flags: 64 });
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
            hostId: userId,
            baseBet: bet,
            players: [
                {
                    id: userId,
                    username: interaction.user.username,
                    betAmount: bet,
                    bets: [] // Array of { type: 'red'|'black'|'even'|'odd'|'number', target: val, wager: amt }
                }
            ],
            message: null
        };

        activeRouletteGames.set(channelId, gameState);
        db.setFishingStatus(userId, guildId, 1);
        db.subtractBalance(userId, guildId, bet);

        const lobbyEmbed = new EmbedBuilder()
            .setTitle('🎰 CASINO ROULETTE TABLE')
            .setColor('#2B2D31')
            .setDescription(`**Host:** ${interaction.user.username}\n**Base Wager:** \`$${bet.toLocaleString()}\`\n\nWaiting for players to join the table...`)
            .addFields({
                name: 'Players Joined (1/6)',
                value: `\`1.\` ${interaction.user.username} (\`$${bet.toLocaleString()}\`)`
            });

        const joinRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('rt_join').setLabel('Join Table').setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('rt_start').setLabel('Open Betting Board').setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId('rt_cancel').setLabel('Cancel Game').setStyle(ButtonStyle.Danger)
        );

        const responseMessage = await interaction.reply({ embeds: [lobbyEmbed], components: [joinRow], fetchReply: true });
        gameState.message = responseMessage;

        const lobbyCollector = responseMessage.createMessageComponentCollector({ time: 25000 });

        lobbyCollector.on('collect', async i => {
            if (i.customId === 'rt_join') {
                if (gameState.players.find(p => p.id === i.user.id)) {
                    return i.reply({ content: 'You have already joined this table.', flags: 64 });
                }
                if (gameState.players.length >= 6) {
                    return i.reply({ content: 'Table is full (Maximum 6 players).', flags: 64 });
                }
                if (db.getBalance(i.user.id, guildId) < bet) {
                    return i.reply({ content: `You need at least \`$${bet.toLocaleString()}\` to join.`, flags: 64 });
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
                    betAmount: bet,
                    bets: []
                });

                const playerList = gameState.players.map((p, idx) => `\`${idx + 1}.\` ${p.username} (\`$${p.betAmount.toLocaleString()}\`)`).join('\n');
                lobbyEmbed.setFields({
                    name: `Players Joined (${gameState.players.length}/6)`,
                    value: playerList
                });

                await interaction.editReply({ embeds: [lobbyEmbed] });
            }

            if (i.customId === 'rt_start') {
                if (i.user.id !== userId) {
                    return i.reply({ content: 'Only the host can start betting early.', flags: 64 });
                }
                await i.deferUpdate();
                lobbyCollector.stop('host_started');
            }

            if (i.customId === 'rt_cancel') {
                if (i.user.id !== userId) {
                    return i.reply({ content: 'Only the host can cancel the table.', flags: 64 });
                }
                await i.deferUpdate();
                lobbyCollector.stop('host_canceled');
            }
        });

        lobbyCollector.on('end', async (_, reason) => {
            if (reason === 'host_canceled') {
                for (const p of gameState.players) {
                    db.addBalance(p.id, guildId, p.betAmount);
                    db.setFishingStatus(p.id, guildId, 0);
                }
                activeRouletteGames.delete(channelId);
                return interaction.editReply({
                    embeds: [
                        new EmbedBuilder()
                            .setTitle('🎰 CASINO ROULETTE — CANCELED')
                            .setColor('#2B2D31')
                            .setDescription('Table canceled by host. All wagers refunded.')
                    ],
                    components: []
                });
            }

            await this.bettingPhase(interaction, gameState);
        });
    },

    async bettingPhase(interaction, gameState) {
        const renderBettingEmbed = () => {
            const playerStatusList = gameState.players.map(p => {
                const betDesc = p.bets.length > 0 
                    ? p.bets.map(b => `\`${b.label}\``).join(', ') 
                    : '⏳ `[No Bets Placed]`';
                return `**${p.username}**: ${betDesc}`;
            }).join('\n');

            return new EmbedBuilder()
                .setTitle('🎰 CASINO ROULETTE — PLACE YOUR BETS')
                .setColor('#2B2D31')
                .setDescription('Select your betting options below. You may place multiple bets using your wager budget!')
                .addFields(
                    { name: 'PAYOUT RATIOS', value: '🔴/⚫ Red or Black: `1:1` | 🔲 Even/Odd: `1:1` | 🎯 Single Number (0-36): `35:1`', inline: false },
                    { name: 'PLAYER BETS', value: playerStatusList, inline: false }
                );
        };

        const betRow1 = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('rt_bet_red').setLabel('🔴 Red (1:1)').setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId('rt_bet_black').setLabel('⚫ Black (1:1)').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('rt_bet_even').setLabel('2️⃣ Even (1:1)').setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('rt_bet_odd').setLabel('1️⃣ Odd (1:1)').setStyle(ButtonStyle.Primary)
        );

        const betRow2 = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('rt_bet_num').setLabel('🎯 Pick Exact Number (35:1)').setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId('rt_spin').setLabel('🌀 Spin Wheel Now').setStyle(ButtonStyle.Success)
        );

        await interaction.editReply({ embeds: [renderBettingEmbed()], components: [betRow1, betRow2] });

        const bettingCollector = gameState.message.createMessageComponentCollector({ time: 30000 });

        await new Promise(resolve => {
            bettingCollector.on('collect', async i => {
                const player = gameState.players.find(p => p.id === i.user.id);
                if (!player) {
                    return i.reply({ content: 'You are not sitting at this table.', flags: 64 });
                }

                if (i.customId === 'rt_spin') {
                    if (i.user.id !== gameState.hostId) {
                        return i.reply({ content: 'Only the host can trigger the wheel spin early.', flags: 64 });
                    }
                    await i.deferUpdate();
                    return bettingCollector.stop('host_spun');
                }

                // Outside Bets (Red, Black, Even, Odd)
                if (['rt_bet_red', 'rt_bet_black', 'rt_bet_even', 'rt_bet_odd'].includes(i.customId)) {
                    const betType = i.customId.replace('rt_bet_', '');
                    const existing = player.bets.find(b => b.type === betType);
                    
                    if (existing) {
                        return i.reply({ content: `You have already placed a bet on **${betType.toUpperCase()}**.`, flags: 64 });
                    }

                    player.bets.push({
                        type: betType,
                        label: betType.toUpperCase(),
                        wager: player.betAmount
                    });

                    await i.reply({ content: `Placed bet on **${betType.toUpperCase()}** (\`$${player.betAmount.toLocaleString()}\`)!`, flags: 64 });
                    await interaction.editReply({ embeds: [renderBettingEmbed()] });
                    return;
                }

                // Straight Up Number Bet
                if (i.customId === 'rt_bet_num') {
                    const randomChoice = crypto.randomInt(0, 37); // Standard sample default target
                    player.bets.push({
                        type: 'number',
                        target: randomChoice,
                        label: `NUM ${randomChoice}`,
                        wager: player.betAmount
                    });

                    await i.reply({ content: `Placed straight-up bet on **Number ${randomChoice}** (\`$${player.betAmount.toLocaleString()}\`)!`, flags: 64 });
                    await interaction.editReply({ embeds: [renderBettingEmbed()] });
                }
            });

            bettingCollector.on('end', () => resolve());
        });

        await this.spinWheel(interaction, gameState);
    },

    async spinWheel(interaction, gameState) {
        // Dramatic spinning animation frame
        const spinFrames = ['🟢 `[ 0 ]`', '🔴 `[ 32 ]`', '⚫ `[ 15 ]`', '🔴 `[ 19 ]`', '⚫ `[ 4 ]`', '🔴 `[ 21 ]`'];
        
        for (const frame of spinFrames) {
            const animationEmbed = new EmbedBuilder()
                .setTitle('🎰 CASINO ROULETTE — SPINNING WHEEL...')
                .setColor('#FEE75C')
                .setDescription(`The dealer launches the ball into the wheel!\n\n🌀 **Ball Landing:** ${frame}`);

            await interaction.editReply({ embeds: [animationEmbed], components: [] });
            await sleep(600);
        }

        // Determine actual random winning slot (0 - 36 CSPRNG)
        const winningNumber = crypto.randomInt(0, 37);
        const winDetails = getNumberDetails(winningNumber);

        const summaryLines = [];

        for (const player of gameState.players) {
            let totalProfit = 0;
            let totalPayout = 0;

            if (player.bets.length === 0) {
                // Auto-refund if user sat out without placing bets
                db.addBalance(player.id, gameState.guildId, player.betAmount);
                summaryLines.push(`**${player.username}**: \`[NO BETS PLACED]\` (Wager Refunded)`);
            } else {
                for (const b of player.bets) {
                    let won = false;
                    let payoutMultiplier = 0;

                    if (b.type === 'red' && RED_NUMBERS.includes(winningNumber)) {
                        won = true;
                        payoutMultiplier = 2; // 1:1 Payout (Returns Wager + 1x)
                    } else if (b.type === 'black' && winningNumber !== 0 && !RED_NUMBERS.includes(winningNumber)) {
                        won = true;
                        payoutMultiplier = 2;
                    } else if (b.type === 'even' && winningNumber !== 0 && winningNumber % 2 === 0) {
                        won = true;
                        payoutMultiplier = 2;
                    } else if (b.type === 'odd' && winningNumber % 2 !== 0) {
                        won = true;
                        payoutMultiplier = 2;
                    } else if (b.type === 'number' && b.target === winningNumber) {
                        won = true;
                        payoutMultiplier = 36; // 35:1 Payout
                    }

                    if (won) {
                        const winAmt = b.wager * payoutMultiplier;
                        totalPayout += winAmt;
                        totalProfit += (winAmt - b.wager);
                    } else {
                        totalProfit -= b.wager;
                    }
                }

                if (totalPayout > 0) {
                    db.addBalance(player.id, gameState.guildId, totalPayout);
                }

                db.trackGamblingStats(player.id, gameState.guildId, totalProfit);

                const profitSign = totalProfit >= 0 ? `+$${totalProfit.toLocaleString()}` : `-$${Math.abs(totalProfit).toLocaleString()}`;
                const tag = totalProfit >= 0 ? 'WIN' : 'LOSS';
                summaryLines.push(`**${player.username}**: \`[${tag}]\` (${profitSign})`);
            }

            db.setFishingStatus(player.id, gameState.guildId, 0);
        }

        const finalEmbed = new EmbedBuilder()
            .setTitle('🎰 CASINO ROULETTE — RESULTS')
            .setColor('#2B2D31')
            .addFields(
                { name: 'WINNING NUMBER', value: `${winDetails.colorEmoji} **${winDetails.number}** (${winDetails.color})`, inline: false },
                { name: 'RESULTS', value: summaryLines.join('\n'), inline: false }
            );

        await interaction.editReply({ embeds: [finalEmbed], components: [] });
        activeRouletteGames.delete(gameState.channelId);
    }
};