const { Events } = require('discord.js');

module.exports = {
    name: Events.ClientReady,
    once: true,
    execute(client) {
        console.log(`✅ Logged in as ${client.user.tag}`);
        console.log(`📂 Database status: Connected`);
        
        // Optional: Set the bot's status
        client.user.setActivity('the fishing reels spin', { type: 3 }); // "Watching the fishing reels spin"
    },
};