const { Events, ActivityType } = require('discord.js');
const db = require('../core/db');
const giveaway = require('../core/giveaway');

module.exports = {
  name: Events.ClientReady,
  once: true,
  execute(client) {
    console.log(`✅ Logged in as ${client.user.tag} • ${client.commandList.length} commands`);
    client.user.setActivity('/help', { type: ActivityType.Listening });

    // Every 10s: end due giveaways + fire due reminders
    setInterval(async () => {
      const now = Date.now();
      for (const g of Object.values(db.data.giveaways)) {
        if (!g.ended && g.endsAt <= now) await giveaway.finish(client, g.messageId).catch(console.error);
      }
      const due = db.data.reminders.filter(r => r.at <= now);
      if (due.length) {
        db.data.reminders = db.data.reminders.filter(r => r.at > now);
        db.save();
        for (const r of due) {
          const ch = await client.channels.fetch(r.channelId).catch(() => null);
          ch?.send(`⏰ <@${r.userId}> reminder: ${r.text}`).catch(() => {});
        }
      }
    }, 10_000);
  },
};
