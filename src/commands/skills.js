const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../database.js');

// Level & XP Formula Constants
const calculateLevel = (xp) => Math.floor(Math.sqrt((xp || 0) / 100)) + 1;
const xpForLevel = (level) => Math.pow(level - 1, 2) * 100;

// Progress Bar Generator
function createProgressBar(xp) {
    const currentLevel = calculateLevel(xp);
    const currentLevelXP = xpForLevel(currentLevel);
    const nextLevelXP = xpForLevel(currentLevel + 1);
    
    const xpInLevel = xp - currentLevelXP;
    const xpNeeded = nextLevelXP - currentLevelXP;
    const progressRatio = Math.min(Math.max(xpInLevel / xpNeeded, 0), 1);
    
    const barLength = 10;
    const filled = Math.round(progressRatio * barLength);
    const empty = barLength - filled;
    
    const bar = '▰'.repeat(filled) + '▱'.repeat(empty);
    const percent = Math.floor(progressRatio * 100);
    
    return { bar, percent, currentLevel, xpInLevel, xpNeeded };
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('skills')
        .setDescription('Displays your skill levels and XP progress')
        .addUserOption(option => 
            option.setName('user')
                .setDescription('View another member\'s skills')
                .setRequired(false)),

    async execute(interaction) {
        const targetUser = interaction.options.getUser('user') || interaction.user;
        const guildId = interaction.guildId;

        db.ensureUser(targetUser.id, guildId);
        const skills = db.getSkills(targetUser.id, guildId) || {};

        const skillList = [
            { name: '🎣 Fishing', key: 'fishing_xp' },
            { name: '🪓 Woodcutting', key: 'woodcutting_xp' },
            { name: '⛏️ Mining', key: 'mining_xp' },
            { name: '🔥 Firemaking', key: 'firemaking_xp' },
            { name: '🍳 Cooking', key: 'cooking_xp' }
        ];

        let totalLevels = 0;
        let skillFields = [];

        for (const skill of skillList) {
            const rawXP = skills[skill.key] || 0;
            const prog = createProgressBar(rawXP);
            totalLevels += prog.currentLevel;

            skillFields.push({
                name: `${skill.name} — **Lvl ${prog.currentLevel}**`,
                value: `\`${prog.bar}\` **${prog.percent}%**\n\`${rawXP.toLocaleString()} total XP\` *(${prog.xpInLevel.toLocaleString()}/${prog.xpNeeded.toLocaleString()} to Lvl${prog.currentLevel + 1})*`,
                inline: false
            });
        }

        const embed = new EmbedBuilder()
            .setTitle(`📊 ${targetUser.username}'s Skill Sheet`)
            .setThumbnail(targetUser.displayAvatarURL({ dynamic: true }))
            .setColor('#5865f2')
            .setDescription(`**Total Level:** \`${totalLevels}\``)
            .addFields(skillFields)
            .setFooter({ text: 'Keep gathering and crafting to raise your levels!' });

        await interaction.reply({ embeds: [embed] });
    }
};