const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');
const db = require('../database.js'); 

// Global trackers
const activeChannels = new Map(); 
const channelQueues = new Map();

module.exports = {
    data: new SlashCommandBuilder()
        .setName('crash')
        .setDescription('Bet and jump off before the rocket explodes!')
        .addIntegerOption(option => 
            option.setName('amount')
                .setDescription('The amount to bet')
                .setRequired(true)
                .setMinValue(1))
        .addNumberOption(option => 
            option.setName('auto_cashout')
                .setDescription('Automatically cash out at this multiplier (e.g. 2.5)')
                .setMinValue(1.01)),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guildId;
        const channelId = interaction.channelId;
        
        let bet;
        let autoCashout = null;

        if (interaction.isChatInputCommand()) {
            bet = interaction.options.getInteger('amount');
            autoCashout = interaction.options.getNumber('auto_cashout');
        } else {
            const parts = interaction.customId.split('_');
            const ownerId = parts[2];
            
            if (interaction.user.id !== ownerId) {
                return interaction.reply({ content: "❌ You cannot rebet for someone else!", flags: [64] });
            }

            bet = parseInt(parts[3]);
            autoCashout = parts[4] !== 'null' ? parseFloat(parts[4]) : null;
        }

        const balance = db.getBalance(userId, guildId);
        if (balance < bet) {
            return interaction.reply({ content: `❌ Insufficient funds!`, flags: [64] });
        }

        if (db.isUserBusy(userId, guildId)) {
            return interaction.reply({ content: "⚠️ You are already busy!", flags: [64] });
        }

        if (activeChannels.has(channelId)) {
            if (!channelQueues.has(channelId)) channelQueues.set(channelId, []);
            const queue = channelQueues.get(channelId);
            db.setFishingStatus(userId, guildId, 1);

            const waitEmbed = new EmbedBuilder()
                .setTitle("⏳ IN QUEUE")
                .setDescription(`The launchpad is busy. You are **#${queue.length + 1}** in line.\n\n**Locked Bet:** \`$${bet.toLocaleString()}\`${autoCashout ? `\n**Auto-Cashout:** \`${autoCashout}x\`` : ''}`)
                .setColor('#FEE75C');

            await interaction.reply({ embeds: [waitEmbed] });
            queue.push({ interaction, userId, username: interaction.user.username, bet, guildId, autoCashout });
            return;
        }

        const initialEmbed = new EmbedBuilder()
            .setTitle("🚀 PREPARING LAUNCH")
            .setDescription(`Initializing systems for **${interaction.user.username}**...`)
            .setColor('#5865F2');
        
        await interaction.reply({ embeds: [initialEmbed] });
        await this.startRocketGame(interaction, userId, guildId, bet, false, autoCashout);
    },

    async startRocketGame(interaction, userId, guildId, bet, wasQueued, autoCashout) {
        const channelId = interaction.channelId;
        activeChannels.set(channelId, { userId, username: interaction.user.username });
        db.setFishingStatus(userId, guildId, 1);
        db.subtractBalance(userId, guildId, bet);

        let multiplier = 1.00;
        let isEnded = false;
        let playerCashedOut = false;
        let finalPlayerMultiplier = 0;

        const getVisualizer = (m, status) => {
            const lineLength = 12;
            const filledSegments = Math.min(Math.floor((m - 1) * 2), lineLength);
            let line = "🟢" + "─".repeat(filledSegments);
            if (status === 'fly') line += "🚀";
            else if (status === 'win') line += "💰";
            else line += "💥";
            return `\`${line}\``;
        };

        const getEmbed = (m, status = 'fly', countdown = null) => {
            const currentPotential = Math.floor(bet * m);
            let title = countdown ? `🚀 LAUNCHING IN ${countdown}s` : "🚀 Rocket Flying...";
            let color = countdown ? '#FFFF00' : '#5865F2';

            if (status === 'crash') {
                title = "💥 KABOOM!";
                color = '#ED4245';
            } else if (playerCashedOut) {
                title = "💰 WATCHING FROM SAFETY...";
                color = '#E67E22'; 
            }

            let description;
            if (countdown) {
                description = `${getVisualizer(1.00, 'fly')}\n\n**Ready for takeoff!**\n**Bet:** \`$${bet.toLocaleString()}\`${autoCashout ? `\n**Auto-Cashout:** \`${autoCashout}x\`` : ''}`;
            } else if (playerCashedOut) {
                description = `${getVisualizer(m, status)}\n\n**Current Height:** \`${m.toFixed(2)}x\`\n**You bailed at:** \`${finalPlayerMultiplier.toFixed(2)}x\`\n**Potential if you stayed:** \`$${currentPotential.toLocaleString()}\``;
            } else {
                description = `${getVisualizer(m, status)}\n\n**Multiplier:** \`${m.toFixed(2)}x\`\n**Potential Win:** \`$${currentPotential.toLocaleString()}\`${autoCashout ? `\n**Auto-Target:** \`${autoCashout}x\`` : ''}`;
            }

            return new EmbedBuilder()
                .setTitle(title)
                .setDescription(description)
                .setColor(color)
                .setFooter({ text: `Bet: $${bet.toLocaleString()} | Player: ${interaction.user.username}` });
        };

        if (wasQueued) {
            for (let i = 3; i > 0; i--) {
                await interaction.editReply({ embeds: [getEmbed(1.00, 'fly', i)] }).catch(() => {});
                await new Promise(r => setTimeout(r, 1000));
            }
        }

        // --- 5% HOUSE EDGE LOGIC ---
        const houseEdge = 0.05; 
        let crashPoint = (1 - houseEdge) / (1 - Math.random());
        
        // Safety Rails
        if (crashPoint < 1.00) crashPoint = 1.00;
        if (crashPoint > 500) crashPoint = 500; // Cap to prevent "infinite" feeling

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('cashout').setLabel('🚀 CASH OUT').setStyle(ButtonStyle.Success)
        );

        const response = await interaction.editReply({ embeds: [getEmbed(multiplier)], components: [row] });

        // --- STABLE ACCELERATION LOOP ---
        const interval = setInterval(async () => {
            if (isEnded) return clearInterval(interval);

            // Balanced Growth Curve
            let growth;
            if (multiplier < 2) {
                growth = 0.15;
            } else if (multiplier < 10) {
                growth = 0.60;
            } else {
                growth = multiplier * 0.10; // 10% exponential acceleration
            }
            
            // Limit max growth per tick to keep UI readable
            if (growth > 25) growth = 25;

            let nextMultiplier = multiplier + growth;

            if (nextMultiplier >= crashPoint) {
                isEnded = true;
                clearInterval(interval);
                return this.finalizeGame(interaction, userId, guildId, bet, crashPoint, playerCashedOut, finalPlayerMultiplier, autoCashout);
            }

            multiplier = nextMultiplier;
            
            // --- AUTO CASHOUT LOGIC ---
            if (!playerCashedOut && autoCashout && multiplier >= autoCashout) {
                playerCashedOut = true;
                finalPlayerMultiplier = autoCashout; 
                db.addBalance(userId, guildId, Math.floor(bet * finalPlayerMultiplier));
                db.trackGamblingStats(userId, guildId, (Math.floor(bet * finalPlayerMultiplier) - bet));

                await interaction.editReply({
                    embeds: [getEmbed(multiplier)],
                    components: [new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId('co').setLabel('🤖 AUTO-CASHED').setStyle(ButtonStyle.Secondary).setDisabled(true)
                    )]
                }).catch(() => {});
            }

            if (!isEnded) {
                await interaction.editReply({ embeds: [getEmbed(multiplier)] }).catch(() => {
                    clearInterval(interval);
                });
            }
        }, 1000);

        const collector = response.createMessageComponentCollector({ filter: i => i.customId === 'cashout', time: 600000 });

        collector.on('collect', async i => {
            if (i.user.id !== userId) return i.reply({ content: "❌ Not your game!", flags: [64] });

            if (!playerCashedOut && !isEnded) {
                playerCashedOut = true;
                finalPlayerMultiplier = multiplier;
                db.addBalance(userId, guildId, Math.floor(bet * finalPlayerMultiplier));
                db.trackGamblingStats(userId, guildId, (Math.floor(bet * finalPlayerMultiplier) - bet));

                await i.update({
                    embeds: [getEmbed(multiplier)],
                    components: [new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId('co').setLabel('💰 CASHED OUT').setStyle(ButtonStyle.Secondary).setDisabled(true)
                    )]
                }).catch(() => {});
            }
        });
    },

    async finalizeGame(interaction, userId, guildId, bet, multiplier, playerCashedOut, finalPlayerMultiplier, autoCashout) {
        const channelId = interaction.channelId;
        db.setFishingStatus(userId, guildId, 0);

        const actualPayout = playerCashedOut ? Math.floor(bet * finalPlayerMultiplier) : 0;
        const potentialPayout = Math.floor(bet * multiplier);
        if (!playerCashedOut) db.trackGamblingStats(userId, guildId, -bet);

        const replayRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`crash_replay_${userId}_${bet}_${autoCashout}`) 
                .setLabel(`Rebet $${bet.toLocaleString()}${autoCashout ? ` (${autoCashout}x)` : ''}`)
                .setStyle(ButtonStyle.Secondary)
        );

        const finalEmbed = new EmbedBuilder()
            .setTitle("💥 KABOOM!")
            .setDescription(`The rocket exploded at **${multiplier.toFixed(2)}x**!`)
            .addFields(
                { name: '👤 Player', value: `${interaction.user.username}`, inline: true },
                { name: '💰 Bet', value: `\`$${bet.toLocaleString()}\``, inline: true },
                { name: '💵 Payout', value: `\`$${actualPayout.toLocaleString()}\``, inline: true },
                { name: '💎 Max Potential', value: `\`$${potentialPayout.toLocaleString()}\``, inline: true }
            )
            .setColor(playerCashedOut ? '#57F287' : '#ED4245')
            .setFooter({ text: `Final Multiplier: ${multiplier.toFixed(2)}x` });

        await interaction.editReply({ embeds: [finalEmbed], components: [replayRow] }).catch(() => {});

        activeChannels.delete(channelId);
        const queue = channelQueues.get(channelId);

        if (queue && queue.length > 0) {
            const next = queue.shift();
            if (db.getBalance(next.userId, next.guildId) < next.bet) {
                db.setFishingStatus(next.userId, next.guildId, 0);
                return;
            }
            this.startRocketGame(next.interaction, next.userId, next.guildId, next.bet, true, next.autoCashout);
        }
    }
};