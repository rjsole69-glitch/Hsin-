const db = require('../core/db');
const gw = require('../core/giveaway');
const { embed, parseDuration, ts, truncate } = require('../core/utils');

const mine = (ctx, id) => {
  const g = db.data.giveaways[id];
  return g && g.guildId === ctx.guild.id ? g : null;
};

module.exports = [
  {
    name: 'gstart',
    aliases: ['giveaway'],
    description: 'Start a giveaway',
    permissions: 'ManageGuild',
    options: [
      { name: 'duration', type: 'string', description: 'How long, e.g. 30m, 2h, 1d', required: true },
      { name: 'winners', type: 'integer', description: 'Number of winners', required: true, min: 1, max: 20 },
      { name: 'prize', type: 'string', description: 'What is the prize?', required: true },
    ],
    async execute(ctx) {
      const ms = parseDuration(ctx.args.duration);
      if (!ms) return ctx.error('Invalid duration. Examples: `30m`, `2h`, `1d`, `1h30m`.');
      if (ms < 10_000) return ctx.error('Giveaways must last at least 10 seconds.');
      const g = {
        guildId: ctx.guild.id, channelId: ctx.channel.id, messageId: null,
        prize: truncate(ctx.args.prize, 200), winners: ctx.args.winners,
        endsAt: Date.now() + ms, hostId: ctx.user.id, entries: [], ended: false, winnerIds: [],
      };
      // Post the giveaway as its own message so the id is stable for slash and prefix alike
      const msg = await ctx.channel.send({ embeds: [gw.giveawayEmbed(g)], components: [gw.enterRow(0)] });
      g.messageId = msg.id;
      db.data.giveaways[msg.id] = g;
      db.save();
      return ctx.reply({ content: `✅ Giveaway started! Message ID: \`${msg.id}\``, ephemeral: true });
    },
  },
  {
    name: 'gend',
    description: 'End a giveaway right now',
    permissions: 'ManageGuild',
    options: [{ name: 'message_id', type: 'string', description: 'Giveaway message ID', required: true }],
    async execute(ctx) {
      const g = mine(ctx, ctx.args.message_id);
      if (!g) return ctx.error('No giveaway with that message ID in this server.');
      if (g.ended) return ctx.error('That giveaway already ended. Use `greroll` to pick new winners.');
      await gw.finish(ctx.client, g.messageId);
      return ctx.reply({ content: '✅ Giveaway ended.', ephemeral: true });
    },
  },
  {
    name: 'greroll',
    aliases: ['reroll'],
    description: 'Pick new winner(s) for an ended giveaway',
    permissions: 'ManageGuild',
    options: [
      { name: 'message_id', type: 'string', description: 'Giveaway message ID', required: true },
      { name: 'count', type: 'integer', description: 'How many new winners (default: original amount)', min: 1, max: 20 },
    ],
    async execute(ctx) {
      const g = mine(ctx, ctx.args.message_id);
      if (!g) return ctx.error('No giveaway with that message ID in this server.');
      if (!g.ended) return ctx.error('That giveaway has not ended yet. Use `gend` first.');
      if (!g.entries.length) return ctx.error('Nobody entered that giveaway.');
      await gw.finish(ctx.client, g.messageId, { reroll: true, count: ctx.args.count });
      return ctx.reply({ content: '🎲 Rerolled!', ephemeral: true });
    },
  },
  {
    name: 'glist',
    description: 'List active giveaways in this server',
    async execute(ctx) {
      const active = Object.values(db.data.giveaways).filter(g => g.guildId === ctx.guild.id && !g.ended);
      if (!active.length) return ctx.reply('No active giveaways.');
      const lines = active.map(g => `🎁 **${g.prize}** • ends ${ts(g.endsAt)} • ${g.entries.length} entries • [jump](https://discord.com/channels/${g.guildId}/${g.channelId}/${g.messageId})`);
      return ctx.reply({ embeds: [embed(lines.join('\n'), 'Active giveaways')] });
    },
  },
];
