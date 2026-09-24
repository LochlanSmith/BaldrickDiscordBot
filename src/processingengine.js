const { EmbedBuilder } = require('discord.js');
const db = require('./database.js');
const recipes = require('./items/recipes.js');
const { getItem } = require('./items/registry.js');
const { getLevelFromXp, getLevelProgress } = require('./utils/leveling.js');

async function processRecipe(interaction, skillKey, recipeKey, amount = 1) {
    const userId = interaction.user.id;
    const guildId = interaction.guildId;
    const username = interaction.user.username;

    const skillRecipes = recipes[skillKey.toLowerCase()];
    if (!skillRecipes) {
        return interaction.editReply({ content: '❌ Invalid crafting skill target.' });
    }

    const recipe = skillRecipes[recipeKey.toLowerCase()];
    if (!recipe) {
        return interaction.editReply({ content: `❌ Unknown recipe \`${recipeKey}\`.` });
    }

    if (typeof db.isUserBusy === 'function' && db.isUserBusy(userId, guildId)) {
        return interaction.editReply({ content: '❌ You are busy performing another task!' });
    }

    // Check Primary Skill Requirements
    const currentXp = db.getSkillXP ? db.getSkillXP(userId, guildId, skillKey) : 0;
    const playerLevel = getLevelFromXp(currentXp);

    if (playerLevel < recipe.levelReq) {
        return interaction.editReply({
            content: `🔒 You need level **${recipe.levelReq}** in **${skillKey.toUpperCase()}** to process **${recipe.name}**! (Current Level: ${playerLevel})`
        });
    }

    // Check Firemaking Requirements (If Applicable)
    if (recipe.firemakingReq) {
        const currentFmXp = db.getSkillXP ? db.getSkillXP(userId, guildId, 'firemaking') : 0;
        const fmLevel = getLevelFromXp(currentFmXp);

        if (fmLevel < recipe.firemakingReq) {
            return interaction.editReply({
                content: `🔒 You need level **${recipe.firemakingReq}** in **FIREMAKING** to cook **${recipe.name}**! (Current Level: ${fmLevel})`
            });
        }
    }

    const userInventory = (db.getInventory ? db.getInventory(userId, guildId) : []) || [];
    const missingIngredients = [];
    const matchedItemsForDeduction = []; // Tracks specific items used for inventory deduction

    // Verify user has sufficient items in inventory
    for (const ingredient of recipe.ingredients) {
        const requiredTotal = ingredient.qty * amount;

        // Support both ID matching and Rarity matching
        let matchingItems = [];
        if (ingredient.id) {
            matchingItems = userInventory.filter(inv => inv.item_id === ingredient.id);
        } else if (ingredient.rarity) {
            matchingItems = userInventory.filter(inv => {
                const itemDetails = getItem(inv.item_id);
                return itemDetails && itemDetails.rarity?.toLowerCase() === ingredient.rarity.toLowerCase();
            });
        }

        const totalAvailable = matchingItems.reduce((acc, curr) => acc + (curr.quantity || 0), 0);

        if (totalAvailable < requiredTotal) {
            const label = ingredient.name || `${ingredient.rarity} Item`;
            missingIngredients.push(`• **${label}**: ${totalAvailable}/${requiredTotal}`);
        } else {
            matchedItemsForDeduction.push({
                ingredient,
                matchingItems,
                requiredTotal
            });
        }
    }

    if (missingIngredients.length > 0) {
        return interaction.editReply({
            content: `❌ You lack the necessary materials to craft **${amount}x ${recipe.name}**:\n` + missingIngredients.join('\n')
        });
    }

    const outputItem = getItem(recipe.id);
    if (!outputItem) {
        return interaction.editReply({ content: '❌ Result item configuration error in registry.' });
    }

    try {
        if (typeof db.setBusyStatus === 'function') {
            db.setBusyStatus(userId, guildId, true);
        } else if (typeof db.setFishingStatus === 'function') {
            db.setFishingStatus(userId, guildId, 1);
        }

        // Deduct raw ingredients
        for (const entry of matchedItemsForDeduction) {
            let remainingToDeduct = entry.requiredTotal;

            for (const item of entry.matchingItems) {
                if (remainingToDeduct <= 0) break;

                const deductQty = Math.min(item.quantity, remainingToDeduct);
                remainingToDeduct -= deductQty;

                if (typeof db.removeItemFromInventory === 'function') {
                    db.removeItemFromInventory(userId, guildId, item.item_id, deductQty);
                } else {
                    db.sellItemById(userId, guildId, item.item_id, deductQty, 0);
                }
            }
        }

        // Calculate XP Rewards
        const totalXp = recipe.xp * amount;
        const totalFmXp = (recipe.firemakingXp || 0) * amount;

        const itemData = {
            id: outputItem.id,
            name: outputItem.name,
            category: outputItem.category || 'crafted',
            value: outputItem.value || 0
        };

        // Add output item to user inventory
        if (typeof db.addItemToInventory === 'function') {
            db.addItemToInventory(userId, guildId, itemData, amount);
        } else {
            db.saveCatch(userId, guildId, itemData, amount);
        }

        // Award Skill XP
        if (db.addSkillXP) {
            db.addSkillXP(userId, guildId, skillKey, totalXp);
            if (totalFmXp > 0) {
                db.addSkillXP(userId, guildId, 'firemaking', totalFmXp);
            }
        }

        const finalXp = db.getSkillXP ? db.getSkillXP(userId, guildId, skillKey) : 0;
        const progress = getLevelProgress(finalXp);

        const xpString = totalFmXp > 0 
            ? `+${totalXp} ${skillKey.toUpperCase()} XP | +${totalFmXp} FIREMAKING XP`
            : `+${totalXp} XP`;

        const embed = new EmbedBuilder()
            .setTitle(`🔨 ${skillKey.toUpperCase()}: ${recipe.name}`)
            .setColor('#f39c12')
            .setDescription(`Successfully crafted **${amount}x ${outputItem.emoji || ''} ${outputItem.name}**!`)
            .addFields(
                { name: '✨ XP Earned', value: xpString, inline: false },
                { name: '📦 Item Category', value: `${(outputItem.category || 'crafted').toUpperCase()}`, inline: true }
            )
            .setFooter({ text: `${username}'s ${skillKey.toUpperCase()} Lvl ${progress.level} (${progress.percent}% to Lvl ${progress.level + 1})` });

        return interaction.editReply({ embeds: [embed] });

    } catch (error) {
        console.error(`Processing Engine Error (${skillKey}):`, error);
        return interaction.editReply({ content: '❌ An error occurred during processing.' });
    } finally {
        if (typeof db.setBusyStatus === 'function') {
            db.setBusyStatus(userId, guildId, false);
        } else if (typeof db.setFishingStatus === 'function') {
            db.setFishingStatus(userId, guildId, 0);
        }
    }
}

module.exports = { processRecipe };