const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../database.js');
const { getItem } = require('../items/registry.js');
const { getLevelFromXp } = require('../utils/leveling.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('equip')
        .setDescription('Equip a tool (rod, axe, pickaxe) from your inventory')
        .addStringOption(option => 
            option.setName('id')
                .setDescription('The ID of the item to equip (e.g., flimsy_rod, rusty_axe, rusty_pickaxe)')
                .setRequired(true)),

    async execute(interaction) {
        const userId = interaction.user.id;
        const guildId = interaction.guildId;
        const itemId = interaction.options.getString('id').toLowerCase().trim();

        // Ensure user exists in SQLite
        db.ensureUser(userId, guildId);

        // 1. Fetch item definition from registry
        const item = getItem(itemId);
        if (!item) {
            return interaction.reply({ 
                content: `❌ The item ID \`${itemId}\` does not exist in the item registry!`, 
                flags: [64] 
            });
        }

        // 2. Check if the user actually owns this item in inventory
        const inventory = db.getInventory(userId, guildId);
        const hasItem = inventory.some(row => 
            (row.item_id === itemId || (row.item_name && row.item_name.toLowerCase() === item.name.toLowerCase())) && row.quantity > 0
        );

        if (!hasItem) {
            return interaction.reply({ 
                content: `❌ You don't have **${item.name}** in your inventory!`, 
                flags: [64] 
            });
        }

        // 3. Categorize item and validate level requirements
        let categoryName = '';
        let emoji = '⚙️';
        let requiredSkill = '';

        if (item.type === 'axe' || itemId.includes('axe')) {
            categoryName = 'Axe';
            emoji = '🪓';
            requiredSkill = 'woodcutting';
        } else if (item.type === 'pickaxe' || itemId.includes('pickaxe')) {
            categoryName = 'Pickaxe';
            emoji = '⛏️';
            requiredSkill = 'mining';
        } else if (item.type === 'rod' || itemId.includes('rod')) {
            categoryName = 'Fishing Rod';
            emoji = '🎣';
            requiredSkill = 'fishing';
        } else {
            return interaction.reply({ 
                content: '❌ You can only equip items categorized as **Fishing Rods**, **Axes**, or **Pickaxes**.', 
                flags: [64] 
            });
        }

        // 4. Check player level against item requirement
        if (item.levelReq) {
            const currentXp = db.getSkillXP ? db.getSkillXP(userId, guildId, requiredSkill) : 0;
            const playerLevel = getLevelFromXp(currentXp);

            if (playerLevel < item.levelReq) {
                return interaction.reply({
                    content: `🔒 You need level **${item.levelReq}** in **${requiredSkill.toUpperCase()}** to equip **${item.name}**! (Current level: ${playerLevel})`,
                    flags: [64]
                });
            }
        }

        // 5. Update Database
        if (requiredSkill === 'woodcutting') {
            db.setEquippedAxe(userId, guildId, item.id || itemId);
        } else if (requiredSkill === 'mining') {
            db.setEquippedPickaxe(userId, guildId, item.id || itemId);
        } else if (requiredSkill === 'fishing') {
            db.setEquipped(userId, guildId, item.id || itemId);
        }

        // 6. Send Confirmation Embed
        const embed = new EmbedBuilder()
            .setTitle(`${emoji} ${categoryName} Equipped`)
            .setDescription(`You are now wielding your **${item.name}**!`)
            .setColor('#2ecc71')
            .setThumbnail(interaction.user.displayAvatarURL());

        await interaction.reply({ embeds: [embed] });
    }
};