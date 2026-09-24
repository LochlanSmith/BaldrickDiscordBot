const { EmbedBuilder } = require('discord.js');
const db = require('./database.js');
const gatheringData = require('./gatheringNodes.js');
const axesData = require('./items/axes.js');
const pickaxesData = require('./items/pickaxes.js');
const { getLevelFromXp, getLevelProgress } = require('./utils/leveling.js');

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function runGatheringLoop(interaction, skillKey, nodeKey, cycles = 5) {
    const userId = interaction.user.id;
    const guildId = interaction.guildId;
    const username = interaction.user.username;

    // Ensure user exists in database
    if (typeof db.ensureUser === 'function') {
        db.ensureUser(userId, guildId);
    }

    const skillConfig = gatheringData[skillKey.toLowerCase()];
    if (!skillConfig) {
        return interaction.editReply({ content: '❌ Invalid skill target specified.' });
    }

    const node = skillConfig.nodes[nodeKey.toLowerCase()];
    if (!node) {
        return interaction.editReply({ content: `❌ Unknown resource \`${nodeKey}\`.` });
    }

    // --- 1. BUSY CHECK ---
    if (typeof db.isUserBusy === 'function' && db.isUserBusy(userId, guildId)) {
        return interaction.editReply({ content: '❌ You are already performing an activity!' });
    }

    // --- 2. TOOL REQUIREMENT CHECK ---
    const targetSkill = (skillConfig.skillName || skillKey).toLowerCase();

    if (targetSkill === 'woodcutting') {
        const equippedAxeId = db.getEquippedAxe ? db.getEquippedAxe(userId, guildId) : null;
        
        if (!equippedAxeId || typeof equippedAxeId !== 'string' || equippedAxeId.trim() === '' || equippedAxeId === 'none') {
            return interaction.editReply({
                content: '🪓 **You need an axe equipped to chop wood!** Use `/equip` to equip an axe from your inventory.'
            });
        }

        const axeData = axesData[equippedAxeId];
        if (axeData && axeData.levelReq && axeData.levelReq > node.levelReq) {
            return interaction.editReply({
                content: `🪓 Your **${axeData.name}** requires Woodcutting level **${axeData.levelReq}** to wield, but this tree requires **${node.levelReq}**.`
            });
        }

    } else if (targetSkill === 'mining') {
        const equippedPickaxeId = db.getEquippedPickaxe ? db.getEquippedPickaxe(userId, guildId) : null;
        
        if (!equippedPickaxeId || typeof equippedPickaxeId !== 'string' || equippedPickaxeId.trim() === '' || equippedPickaxeId === 'none') {
            return interaction.editReply({
                content: '⛏️ **You need a pickaxe equipped to mine ore!** Use `/equip` to equip a pickaxe from your inventory.'
            });
        }

        const pickData = pickaxesData[equippedPickaxeId];
        if (pickData && pickData.levelReq && pickData.levelReq > node.levelReq) {
            return interaction.editReply({
                content: `⛏️ Your **${pickData.name}** requires Mining level **${pickData.levelReq}** to wield, but this rock requires **${node.levelReq}**.`
            });
        }

    } else if (targetSkill === 'fishing') {
        const equippedRodId = db.getEquipped ? db.getEquipped(userId, guildId) : null;
        
        if (!equippedRodId || typeof equippedRodId !== 'string' || equippedRodId.trim() === '' || equippedRodId === 'none') {
            return interaction.editReply({
                content: '🎣 **You need a fishing rod equipped to fish!** Use `/equip` to equip a fishing rod.'
            });
        }
    }

    // --- 3. PLAYER SKILL LEVEL CHECK ---
    const currentXp = db.getSkillXP ? db.getSkillXP(userId, guildId, skillConfig.skillName) : 0;
    const playerLevel = getLevelFromXp(currentXp);

    if (playerLevel < node.levelReq) {
        return interaction.editReply({
            content: `🔒 You need level **${node.levelReq}** in **${skillConfig.skillName.toUpperCase()}** to gather **${node.name}**! (Current level: ${playerLevel})`
        });
    }

    try {
        // Set user status to busy
        if (typeof db.setBusyStatus === 'function') {
            db.setBusyStatus(userId, guildId, true);
        } else if (typeof db.setFishingStatus === 'function') {
            db.setFishingStatus(userId, guildId, 1);
        }

        let totalGathered = 0;
        let totalXpGained = 0;

        const embed = new EmbedBuilder()
            .setTitle(`${skillConfig.toolEmoji} ${skillConfig.verb}: ${node.name}`)
            .setDescription(`*Starting ${skillConfig.skillName} session...* ${skillConfig.toolEmoji}`)
            .setColor(skillConfig.color)
            .addFields(
                { name: '📦 Resources Collected', value: '0', inline: true },
                { name: '✨ XP Earned', value: '0 XP', inline: true }
            );

        await interaction.editReply({ embeds: [embed] });

        const itemData = {
            id: node.id,
            name: node.name,
            category: node.category,
            value: node.value
        };

        // --- GATHERING LOOP ---
        for (let cycle = 1; cycle <= cycles; cycle++) {
            await sleep(2000);

            totalGathered++;
            totalXpGained += node.xp;

            // Save gathered item to database
            if (typeof db.addItemToInventory === 'function') {
                db.addItemToInventory(userId, guildId, itemData, 1);
            } else {
                db.saveCatch(userId, guildId, itemData, 1);
            }

            // Award Skill XP
            db.addSkillXP(userId, guildId, skillConfig.skillName, node.xp);

            embed.setDescription(`*${skillConfig.verb} ${node.name}...* (${cycle}/${cycles}) ${skillConfig.toolEmoji}`)
                .setFields(
                    { name: '📦 Resources Collected', value: `${totalGathered}x ${node.emoji || ''} ${node.name}`, inline: true },
                    { name: '✨ XP Earned', value: `+${totalXpGained} XP`, inline: true }
                );

            await interaction.editReply({ embeds: [embed] });
        }

        const finalXp = db.getSkillXP(userId, guildId, skillConfig.skillName);
        const progress = getLevelProgress(finalXp);

        embed.setTitle(`✅ ${skillConfig.verb} Trip Completed!`)
            .setDescription(`You safely stored **${totalGathered}x ${node.emoji || ''} ${node.name}** in your inventory.`)
            .setFooter({ text: `${username}'s ${skillConfig.skillName.toUpperCase()} Lvl ${progress.level} (${progress.percent}% to Lvl ${progress.level + 1})` });

        return interaction.editReply({ embeds: [embed] });

    } catch (error) {
        console.error(`Gathering Engine Error (${skillKey}):`, error);
        return interaction.editReply({ content: '❌ An error occurred during the gathering session.' });
    } finally {
        // Clear busy state
        if (typeof db.setBusyStatus === 'function') {
            db.setBusyStatus(userId, guildId, false);
        } else if (typeof db.setFishingStatus === 'function') {
            db.setFishingStatus(userId, guildId, 0);
        }
    }
}

module.exports = { runGatheringLoop };