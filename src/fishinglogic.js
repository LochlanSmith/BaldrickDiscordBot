const junkData = require('./items/junk.js');
const treasureItems = require('./items/treasure.js');
const db = require('./database.js');
const { getLevelFromXp, getLevelProgress } = require('./utils/leveling.js');
const { EmbedBuilder } = require('discord.js');
const path = require('path');

const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function runFishingLoop(interaction, locationInput, costInput, testConfig = {}) {
    const userId = interaction.user.id;
    const guildId = interaction.guildId;
    const username = interaction.user.username;

    try {
        // --- 1. SET ACTIVITY LOCK ---
        db.setFishingStatus(userId, guildId, 1);

        const location = locationInput.toLowerCase();
        const cost = Number(costInput) || 0;
        
        let fishData = {};
        if (location !== 'sewer') {
            fishData = require(path.join(__dirname, 'items', 'fish', `${location}.js`));
        }
        
        const maxCasts = testConfig.iterations || (testConfig.isTest ? testConfig.iterations : 25);
        
        let catchesStrings = [];      
        let rawCatches = [];    // Store the raw objects for the return results
        let totalValue = 0;
        let totalXpGained = 0;

        const embed = new EmbedBuilder()
            .setTitle(`🎣 Fishing: ${location.toUpperCase()}${testConfig.isTest ? ' (TEST MODE)' : ''}`)
            .setColor(location === 'sewer' ? '#4B5320' : '#5865F2')
            .addFields(
                { name: '💰 Total Value', value: '$0', inline: true },
                { name: '💵 Net Profit', value: `-$${cost.toLocaleString()}`, inline: true },
                { name: '✨ XP Earned', value: '+0 XP', inline: true }
            );

        await interaction.editReply({ embeds: [embed] });

        for (let i = 1; i <= maxCasts; i++) {
            let currentItem = null;

            // --- 2. ANIMATION LOGIC ---
            if (maxCasts === 1) {
                const animStages = [
                    "Fishing .", 
                    "Fishing . .", 
                    "Fishing . . .", 
                    "🐟 Something is nibbling...", 
                    "✨ **BITE!** ✨"
                ];
                for (const stage of animStages) {
                    embed.setDescription(`**${stage}**`);
                    await interaction.editReply({ embeds: [embed] });
                    await wait(1000); 
                }
            } else {
                embed.setDescription(`**Casting...** (${i}/${maxCasts}) 🎣\n\n${catchesStrings.slice(-10).join('\n')}`);
                await interaction.editReply({ embeds: [embed] });
                await wait(1200); 
            }

            // --- 3. PROBABILITY LOGIC ---
            if (testConfig.isTest) {
                const testRoll = Math.random();
                const rarity = (testRoll <= testConfig.legendaryChance) ? 'Legendary' : 'Common';
                const possibleFish = Object.values(fishData).filter(f => f.rarity === rarity);
                if (possibleFish.length > 0) {
                    currentItem = { ...possibleFish[Math.floor(Math.random() * possibleFish.length)] };
                }
            } else {
                if (Math.random() <= 0.92) { 
                    if (location === 'sewer') {
                        if (Math.random() <= 0.01) { 
                            const keys = Object.keys(treasureItems);
                            currentItem = { ...treasureItems[keys[Math.floor(Math.random() * keys.length)]], isTreasure: true };
                        } else { 
                            const keys = Object.keys(junkData);
                            currentItem = { ...junkData[keys[Math.floor(Math.random() * keys.length)]] };
                        }
                    } else {
                        const typeRoll = Math.random();
                        if (typeRoll <= 0.10) { 
                            if (Math.random() <= 0.01) {
                                const keys = Object.keys(treasureItems);
                                currentItem = { ...treasureItems[keys[Math.floor(Math.random() * keys.length)]], isTreasure: true };
                            } else {
                                const keys = Object.keys(junkData);
                                currentItem = { ...junkData[keys[Math.floor(Math.random() * keys.length)]] };
                            }
                        } else { 
                            const rarityRoll = Math.random() * 100;
                            let rarity = 'Common';
                            if (rarityRoll <= 0.1) rarity = 'Legendary';
                            else if (rarityRoll <= 0.6) rarity = 'Epic';
                            else if (rarityRoll <= 3.6) rarity = 'Rare';
                            else if (rarityRoll <= 18.6) rarity = 'Uncommon';
                            
                            const possibleFish = Object.values(fishData).filter(f => f.rarity === rarity);
                            if (possibleFish.length > 0) {
                                currentItem = { ...possibleFish[Math.floor(Math.random() * possibleFish.length)] };
                            }
                        }
                    }
                }
            }

            // --- 4. LEGENDARY REELING ---
            if (currentItem && currentItem.rarity === 'Legendary') {
                embed.setColor('#FFD700').setTitle('🚨 !!! LEGENDARY ON THE LINE !!! 🚨');
                const reelMessages = ["🌊 Thrashing!", "🎣 Rod bending!", "⚙️ Drag screaming!", "💪 Pulling...", "🌊 Shadow below...", "💦 Splashing!", "🎣 Hang on!", "✨ Glowing line!", "🔱 Surfacing!", "🚀 LIFTING!"];
                for (let s = 0; s < 10; s++) {
                    const progress = "█".repeat(s + 1) + "░".repeat(9 - s);
                    embed.setDescription(`**[REELING]** ${reelMessages[s]}\n\n${progress}`);
                    await interaction.editReply({ embeds: [embed] });
                    await wait(1000); 
                }
                embed.setTitle(`🎣 Fishing: ${location.toUpperCase()}`).setColor(location === 'sewer' ? '#4B5320' : '#5865F2');
            }

            if (currentItem) {
                db.saveCatch(userId, guildId, currentItem); // Pass the whole item object to handle IDs/Names correctly
                
                // --- XP LOGIC INTEGRATION ---
                const xpGained = currentItem.xp || (
                    currentItem.rarity === 'Legendary' ? 300 :
                    currentItem.rarity === 'Epic' ? 140 :
                    currentItem.rarity === 'Rare' ? 65 :
                    currentItem.rarity === 'Uncommon' ? 35 : 15
                );
                
                db.addSkillXP(userId, guildId, 'fishing', xpGained);
                totalXpGained += xpGained;

                const itemValue = currentItem.value || 0;
                const entry = `${currentItem.emoji} **${currentItem.name}** ($${itemValue})${currentItem.isTreasure ? ' ✨' : ''}`;
                
                catchesStrings.push(entry);
                rawCatches.push(currentItem); // Store raw object for interactionCreate
                totalValue += itemValue;
            } else {
                catchesStrings.push(`*...nothing caught*`);
            }

            const netProfit = totalValue - cost;
            embed.setFields(
                { name: '💰 Total Value', value: `$${totalValue.toLocaleString()}`, inline: true },
                { name: '💵 Net Profit', value: (netProfit >= 0 ? `📈 +$` : `📉 -$`) + Math.abs(netProfit).toLocaleString(), inline: true },
                { name: '✨ XP Earned', value: `+${totalXpGained.toLocaleString()} XP`, inline: true }
            );
            await interaction.editReply({ embeds: [embed] });
        }

        db.recordExpenditure(userId, guildId, cost, location);

        // --- 5. FINAL RESULTS SUMMARY ---
        const finalNet = totalValue - cost;
        let finalStatus;
        let finalColor;

        if (location === 'sewer') {
            const hasTreasure = catchesStrings.some(item => item.includes('✨'));
            finalStatus = hasTreasure ? '💎 TREASURE! 💎' : '🗑️ ALL JUNK 🗑️';
            finalColor = hasTreasure ? '#FFD700' : '#808080';
        } else {
            finalStatus = finalNet >= 0 ? 'PROFIT!' : 'LOSS';
            finalColor = finalNet > 0 ? '#00FF00' : (finalNet < 0 ? '#FF0000' : '#FFFF00');
        }

        const currentFishingXp = db.getSkillXP(userId, guildId, 'fishing');
        const currentFishingLevel = getLevelFromXp(currentFishingXp);

        embed.setTitle(`✅ ${username}'s Trip Results: ${finalStatus}`)
             .setColor(finalColor)
             .setDescription(`**Location:** ${location.toUpperCase()}\n\n${catchesStrings.join('\n') || "*Bucket empty.*"}`)
             .setFooter({ text: `Catches saved to /inventory • Fishing Level: ${currentFishingLevel}` });

        // RETURN DATA for interactionCreate to use
        return { 
            embeds: [embed], 
            catches: rawCatches, 
            totalValue: totalValue,
            netProfit: finalNet,
            xpGained: totalXpGained
        };

    } catch (error) {
        console.error("Fishing Loop Error:", error);
        return { content: `❌ **Error:** ${error.message}`, flags: [64] };
    } finally {
        db.setFishingStatus(userId, guildId, 0);
    }
}

module.exports = { runFishingLoop };