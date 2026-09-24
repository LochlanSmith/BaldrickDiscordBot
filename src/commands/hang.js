const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const TOSU_BOT_ID = '1291071016877035653'; 
const TARGET_NUMBER = 7;

module.exports = {
    data: new SlashCommandBuilder()
        .setName('trial')
        .setDescription('Run a Town of Salem trial simulation!'),

    async execute(interaction) {
        const targetUser = await interaction.client.users.fetch(TOSU_BOT_ID).catch(() => null);

        if (!targetUser) {
            return interaction.reply({
                content: '❌ **TOSU Bot** could not be found.',
                flags: 64
            });
        }

        // ==========================================
        // PHASE 1: THE ACCUSATION
        // ==========================================
        const accuseEmbed = new EmbedBuilder()
            .setTitle(`⚖️ THE TOWN HAS DECIDED!`)
            .setColor('#D00000')
            .setDescription(`**${interaction.user.username}** has called out **#${TARGET_NUMBER} ${targetUser.username}**!`)
            .addFields(
                { name: '⚖️ On the Stand', value: `\`#${TARGET_NUMBER}\` <@${TOSU_BOT_ID}>`, inline: true },
                { name: '📜 Accusation', value: '`Suspicion of Impostor / Mafia`', inline: true }
            )
            .setThumbnail(targetUser.displayAvatarURL())
            .setFooter({ text: 'The Town of Salem is listening...' });

        await interaction.reply({ embeds: [accuseEmbed] });

        // Sheriff Line 1
        await sleep(1500);
        await interaction.channel.send("Sheriff N1: 7 sus. Get him up.");

        // Wait for TOSU Bot's reaction in chat ("WAIT! I was jailed N1...")
        await sleep(4500);

        // Sheriff Line 2
        await interaction.channel.send("Two sheriffs? Yeah right, executioner or maf. Up with 7.");
        await sleep(2000);

        // ==========================================
        // PHASE 2: DEFENSE & VOTING
        // ==========================================
        const votes = { guilty: 0, innocent: 0, abstain: 0 };
        const votedUsers = new Set();

        const voteRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('vote_guilty').setLabel('Guilty').setStyle(ButtonStyle.Danger).setEmoji('⚖️'),
            new ButtonBuilder().setCustomId('vote_inno').setLabel('Innocent').setStyle(ButtonStyle.Success).setEmoji('🛡️'),
            new ButtonBuilder().setCustomId('vote_abstain').setLabel('Abstain').setStyle(ButtonStyle.Secondary).setEmoji('🤐')
        );

        const defenseEmbed = new EmbedBuilder()
            .setTitle(`⚖️ DEFENSE PHASE — #${TARGET_NUMBER} ${targetUser.username}`)
            .setColor('#E0A96D')
            .setDescription(`The Town is listening to the defense. Cast your verdict!\n\n⏳ **Time Remaining:** 12 seconds`)
            .addFields(
                { name: 'Guilty Votes', value: '` 0 `', inline: true },
                { name: 'Innocent Votes', value: '` 0 `', inline: true }
            );

        const msg = await interaction.followUp({ embeds: [defenseEmbed], components: [voteRow], fetchReply: true });

        // Prompt TOSU Bot for its role
        await sleep(1000);
        await interaction.channel.send("Role?");

        // Collect votes for 12 seconds
        const collector = msg.createMessageComponentCollector({ time: 12000 });

        collector.on('collect', async i => {
            if (['vote_guilty', 'vote_inno', 'vote_abstain'].includes(i.customId)) {
                if (votedUsers.has(i.user.id)) {
                    return i.reply({ content: 'You have already cast your vote!', flags: 64 });
                }

                votedUsers.add(i.user.id);
                if (i.customId === 'vote_guilty') votes.guilty++;
                if (i.customId === 'vote_inno') votes.innocent++;
                if (i.customId === 'vote_abstain') votes.abstain++;

                const liveEmbed = EmbedBuilder.from(defenseEmbed).setFields(
                    { name: 'Guilty Votes', value: `\` ${votes.guilty} \``, inline: true },
                    { name: 'Innocent Votes', value: `\` ${votes.innocent} \``, inline: true }
                );

                await i.deferUpdate();
                await interaction.editReply({ embeds: [liveEmbed] });
            }
        });

        await sleep(12000); // Wait for voting timer to finish
        // --- PHASE 3: THE VERDICT ---
        const isGuilty = votes.guilty >= votes.innocent;

        const verdictEmbed = new EmbedBuilder()
            .setTitle(`⚖️ THE TOWN HAS SPOKEN!`)
            .setColor(isGuilty ? '#8B0000' : '#2E8B57')
            .setDescription(
                isGuilty 
                    ? `The Town has decided to **hang** **#${TARGET_NUMBER} ${targetUser.username}** by a vote of **${votes.guilty} to ${votes.innocent}**!`
                    : `The Town has decided to **pardon** **#${TARGET_NUMBER} ${targetUser.username}**!`
            );

        await interaction.editReply({ embeds: [verdictEmbed], components: [] });
        await sleep(3500);

        if (!isGuilty) return;

        // --- PHASE 4: THE EXECUTION ANIMATION ---
        const executionSteps = [
            `🪢 *The gallows floor drops beneath #${TARGET_NUMBER} ${targetUser.username}...*`,
            `🪢 *The neck snaps with a loud CRACK. #${TARGET_NUMBER} ${targetUser.username} has died on the gallows!*`,
            `📜 *Searching their body for a last will...*`
        ];

        for (const step of executionSteps) {
            const stepEmbed = new EmbedBuilder()
                .setTitle(`☠️ EXECUTION OF #${TARGET_NUMBER} ${targetUser.username}`)
                .setColor('#1A1A1A')
                .setDescription(step);

            await interaction.editReply({ embeds: [stepEmbed] });
            await sleep(2500);
        }

        // --- PHASE 5: ROLE REVEAL ---
        const roleRevealEmbed = new EmbedBuilder()
            .setTitle(`💀 ROLE REVEAL`)
            .setColor('#9400D3') // Jester Purple
            .setDescription(`**#${TARGET_NUMBER} ${targetUser.username}**'s role was **JESTER**! 🤡`)
            .addFields(
                { 
                    name: '📜 Last Will', 
                    value: '```txt\nNight 1: Visiting nobody\nNight 2: Framing #3\nIf I die on the gallows, my haunting takes #2!\n```' 
                },
                { 
                    name: '⚠️ Town Outcome', 
                    value: '**THE JESTER WILL HAVE HIS REVENGE FROM BEYOND THE GRAVE!**' 
                }
            )
            .setThumbnail(targetUser.displayAvatarURL());

        await interaction.editReply({ embeds: [roleRevealEmbed] });
    }
};