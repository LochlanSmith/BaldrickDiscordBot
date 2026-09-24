const { 
    SlashCommandBuilder, 
    EmbedBuilder, 
    ActionRowBuilder, 
    ButtonBuilder, 
    ButtonStyle, 
    ComponentType,
    Collection
} = require('discord.js');
const TownOfSalem = require('../TownOfSalem.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('townofsalem')
        .setDescription('Open a lobby to start a Town of Salem game'),

    async execute(interaction) {
        // Ensure activeGames collection exists on client
        if (!interaction.client.activeGames) {
            interaction.client.activeGames = new Collection();
        }

        // Prevent multiple games in the same channel
        if (interaction.client.activeGames.has(interaction.channelId)) {
            return interaction.reply({ 
                content: '❌ A Town of Salem game is already running or being set up in this channel!', 
                ephemeral: true 
            });
        }

        const host = interaction.user;
        const lobbyPlayers = [host]; // Host automatically joins
        const MIN_PLAYERS = 3;       // 3-player minimum

        // Function to generate the Lobby Embed
        const buildLobbyEmbed = () => {
            const playerList = lobbyPlayers.map((u, i) => `${i + 1}. <@${u.id}>`).join('\n');
            return new EmbedBuilder()
                .setTitle('🎭 Town of Salem — Game Lobby')
                .setDescription(
                    `**Host:** <@${host.id}>\n` +
                    `Click **Join** to play! The game needs at least **${MIN_PLAYERS} players** to start.\n\n` +
                    `### 👥 Joined Players (${lobbyPlayers.length}):\n${playerList}`
                )
                .setColor('#9b59b6')
                .setFooter({ text: 'Lobby expires in 5 minutes if not started.' });
        };

        // Build Lobby Buttons
        const getLobbyButtons = () => {
            return new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('tos_lobby_join')
                    .setLabel('🟢 Join Game')
                    .setStyle(ButtonStyle.Success),
                new ButtonBuilder()
                    .setCustomId('tos_lobby_leave')
                    .setLabel('🔴 Leave Game')
                    .setStyle(ButtonStyle.Danger),
                new ButtonBuilder()
                    .setCustomId('tos_lobby_start')
                    .setLabel('🚀 Start Game')
                    .setStyle(ButtonStyle.Primary),
                new ButtonBuilder()
                    .setCustomId('tos_lobby_cancel')
                    .setLabel('❌ Cancel')
                    .setStyle(ButtonStyle.Secondary)
            );
        };

        // Reserve channel in activeGames during lobby creation
        interaction.client.activeGames.set(interaction.channelId, true);

        // Send Initial Lobby Message
        const lobbyMessage = await interaction.reply({
            embeds: [buildLobbyEmbed()],
            components: [getLobbyButtons()],
            fetchReply: true
        });

        // Create a collector to listen for lobby button clicks (valid for 5 minutes)
        const collector = lobbyMessage.createMessageComponentCollector({
            componentType: ComponentType.Button,
            time: 300000 
        });

        collector.on('collect', async (i) => {
            try {
                const user = i.user;

                // --- JOIN ---
                if (i.customId === 'tos_lobby_join') {
                    if (lobbyPlayers.some(p => p.id === user.id)) {
                        return await i.reply({ content: '⚠️ You are already in the lobby!', ephemeral: true });
                    }
                    lobbyPlayers.push(user);
                    await i.update({ embeds: [buildLobbyEmbed()] });
                }

                // --- LEAVE ---
                else if (i.customId === 'tos_lobby_leave') {
                    const index = lobbyPlayers.findIndex(p => p.id === user.id);
                    if (index === -1) {
                        return await i.reply({ content: '⚠️ You are not in the lobby!', ephemeral: true });
                    }
                    if (user.id === host.id) {
                        return await i.reply({ content: '❌ Host cannot leave! Use **Cancel** to abort the lobby.', ephemeral: true });
                    }
                    lobbyPlayers.splice(index, 1);
                    await i.update({ embeds: [buildLobbyEmbed()] });
                }

                // --- START GAME ---
                else if (i.customId === 'tos_lobby_start') {
                    if (user.id !== host.id) {
                        return await i.reply({ content: '❌ Only the lobby host can start the game!', ephemeral: true });
                    }
                    if (lobbyPlayers.length < MIN_PLAYERS) {
                        return await i.reply({ 
                            content: `❌ You need at least **${MIN_PLAYERS} players** to start! (Currently: ${lobbyPlayers.length})`, 
                            ephemeral: true 
                        });
                    }

                    // Stop collecting lobby interactions and mark start
                    collector.stop('start');
                    await i.deferUpdate();
                }

                // --- CANCEL ---
                else if (i.customId === 'tos_lobby_cancel') {
                    if (user.id !== host.id) {
                        return await i.reply({ content: '❌ Only the lobby host can cancel the lobby!', ephemeral: true });
                    }
                    collector.stop('cancel');
                    await i.deferUpdate();
                }
            } catch (err) {
                if (err.code === 10062) {
                    console.warn('Lobby interaction token expired before response completed.');
                } else {
                    console.error('Lobby interaction error:', err);
                }
            }
        });

        // When the collector closes (game starts, host cancels, or time expires)
        collector.on('end', async (_, reason) => {
            if (reason === 'start') {
                // Disable lobby controls
                await interaction.editReply({
                    content: '🚀 **Game is starting! Preparing roles...**',
                    embeds: [],
                    components: []
                }).catch(() => {});

                // Instantiate and register active game
                const game = new TownOfSalem(interaction.channel, lobbyPlayers);
                interaction.client.activeGames.set(interaction.channelId, game);

                // Attach listener so active game handles night actions, DMs, and votes
                const gameInteractionListener = async (gameInteraction) => {
                    const activeGame = interaction.client.activeGames.get(interaction.channelId);
                    if (activeGame === game) {
                        try {
                            await game.handleInteraction(gameInteraction);
                        } catch (err) {
                            console.error('In-game interaction error:', err);
                        }
                    } else {
                        // Unbind listener once game ends or gets deleted
                        interaction.client.removeListener('interactionCreate', gameInteractionListener);
                    }
                };

                interaction.client.on('interactionCreate', gameInteractionListener);

                await game.start();
            } else if (reason === 'cancel') {
                interaction.client.activeGames.delete(interaction.channelId);
                await interaction.editReply({
                    content: '❌ **Lobby was cancelled by the host.**',
                    embeds: [],
                    components: []
                }).catch(() => {});
            } else {
                // Expired due to 5 min timeout
                interaction.client.activeGames.delete(interaction.channelId);
                await interaction.editReply({
                    content: '⏰ **Lobby timed out due to inactivity.**',
                    embeds: [],
                    components: []
                }).catch(() => {});
            }
        });
    }
};