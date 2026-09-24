const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../database.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('profile')
        .setDescription('View fishing stats, skills, equipment, gambling history, and balance')
        .addUserOption(option => 
            option.setName('user')
                .setDescription('View another member\'s profile')
                .setRequired(false)),

    async execute(interaction) {
        // Target user (allows inspecting self or another server member)
        const targetUser = interaction.options.getUser('user') || interaction.user;
        const guildId = interaction.guildId;

        // Ensure user exists and get their database data
        db.ensureUser(targetUser.id, guildId);
        const stats = db.getStats(targetUser.id, guildId) || {};
        const skills = typeof db.getSkills === 'function' ? (db.getSkills(targetUser.id, guildId) || {}) : {};
        const inventory = typeof db.getInventory === 'function' ? (db.getInventory(targetUser.id, guildId) || []) : [];

        // Fetch GuildMember to derive exact server join timestamp
        const member = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
        const joinedGuildTimestamp = member?.joinedTimestamp 
            ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:R>` 
            : 'Unknown';

        // Core Financial Calculations
        const balance = stats.balance || 0;
        const spent = stats.total_spent || 0;
        const earned = stats.total_earned || 0;
        
        // Fishing P/L
        const fishingPnL = earned - spent; 
        const fishPnLText = fishingPnL >= 0 
            ? `📈 +$${fishingPnL.toLocaleString()}` 
            : `📉 -$${Math.abs(fishingPnL).toLocaleString()}`;

        // Gambling P/L
        const gamblingPnL = stats.gambling_net_profit || 0;
        const gambPnLText = gamblingPnL >= 0 
            ? `🟩 +$${gamblingPnL.toLocaleString()}` 
            : `🟥 -$${Math.abs(gamblingPnL).toLocaleString()}`;

        const totalTrips = stats.trip_count || 0;

        // Parse Charter Breakdown
        let charterBreakdown = "No trips recorded yet.";
        try {
            const data = JSON.parse(stats.charter_data || '{}');
            const entries = Object.entries(data);
            if (entries.length > 0) {
                charterBreakdown = entries
                    .map(([zone, count]) => `📍 **${zone.toUpperCase()}**:${count} trips`)
                    .join('\n');
            }
        } catch (e) {
            console.error("Error parsing charter data:", e);
        }

        // Equipment Formatting
        const formatItem = (id) => id ? `\`${id.replace(/_/g, ' ')}\`` : '*None*';
        const equippedRod = stats.equipped_id;
        const equippedAxe = stats.equipped_axe_id;
        const equippedPick = stats.equipped_pickaxe_id;

        // Total Inventory Count
        const totalItems = inventory.reduce((sum, item) => sum + item.quantity, 0);

        // Skills Summary Formatting
        const getLvl = (xp) => Math.floor(Math.sqrt((xp || 0) / 100)) + 1;
        const skillSummary = 
            `🎣 **Fish:** Lvl ${getLvl(skills.fishing_xp)} | ` +
            `🪓 **Wood:** Lvl ${getLvl(skills.woodcutting_xp)} | ` +
            `⛏️ **Mine:** Lvl ${getLvl(skills.mining_xp)}`;

        // Dynamic Embed Color based on overall Fishing P/L
        const embedColor = fishingPnL >= 0 ? '#00FF00' : '#FF4500';

        const embed = new EmbedBuilder()
            .setTitle(`👤 Profile: ${targetUser.username}`)
            .setColor(embedColor)
            .setThumbnail(targetUser.displayAvatarURL({ dynamic: true }))
            .addFields(
                { 
                    name: '📜 Overview', 
                    value: `• **Joined Server:** ${joinedGuildTimestamp}\n` +
                           `• **Location:** \`${(stats.current_location || 'lake').toUpperCase()}\`\n` +
                           `• **Inventory:** \`${totalItems.toLocaleString()} items\``,
                    inline: false 
                },
                { 
                    name: '💰 Finances & Stats', 
                    value: `• **Wallet:** \`$${balance.toLocaleString()}\`\n` +
                           `• **Fishing P/L:** \`${fishPnLText}\` *(Spent: $${spent.toLocaleString()} \vert{} Earned:$${earned.toLocaleString()})*\n` +
                           `• **Gambling P/L:** \`${gambPnLText}\``,
                    inline: false 
                },
                { 
                    name: '🛠️ Equipped Gear', 
                    value: `• **Rod:** ${formatItem(equippedRod)}\n` +
                           `• **Axe:** ${formatItem(equippedAxe)}\n` +
                           `• **Pickaxe:** ${formatItem(equippedPick)}`,
                    inline: true 
                },
                { 
                    name: '⭐ Skill Levels', 
                    value: skillSummary,
                    inline: false 
                },
                { 
                    name: `🚢 Charter Trips (${totalTrips} total)`, 
                    value: charterBreakdown,
                    inline: false 
                }
            )
            .setFooter({ text: 'The house always wins... eventually.' })
            .setTimestamp();

        await interaction.reply({ embeds: [embed] });
    },
};