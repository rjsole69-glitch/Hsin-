const { EmbedBuilder, ChannelType } = require('discord.js');
const db = require('../core/db');
const { COLOR, embed, parseDuration, formatDuration, ts } = require('../core/utils');

const LABELS = {
  tts: '🗣️ TTS', autoresponder: '🤖 Auto Responder', music: '🎵 Music', utility: '🛠️ Utility', admin: '👑 Admin',
  giveaway: '🎁 Giveaway', community: '👥 Community', welcome: '👋 Welcome', moderation: '🛡️ Moderation',
  fun: '🎉 Fun', dm: '📩 Direct Message', ticket: '🎫 Tickets', steal: '😀 Emoji & Sticker',
};

module.exports = [
  {
    name: 'ping',
    description: 'Check the bot latency',
    async execute(ctx) {
      return ctx.reply(`🏓 Pong! WebSocket: **${Math.round(ctx.client.ws.ping)}ms**`);
    },
  },
  {
    name: 'help',
    aliases: ['commands', 'h'],
    description: 'Show all commands, or details of one command',
    options: [{ name: 'command', type: 'string', description: 'Command name' }],
    async execute(ctx) {
      const name = ctx.args.command?.toLowerCase().replace(/^[!\/]/, '');
      if (name) {
        const c = ctx.client.commands.get(name);
        if (!c) return ctx.error('Unknown command.');
        const usage = c.options.map(o => (o.required ? `<${o.name}>` : `[${o.name}]`)).join(' ');
        return ctx.reply({
          embeds: [embed(
            `${c.description}\n\n**Usage:** \`/${c.name} ${usage}\` or \`${ctx.isSlash ? '!' : ctx.prefix}${c.name} ${usage}\`` +
            (c.aliases?.length ? `\n**Aliases:** ${c.aliases.map(a => `\`${a}\``).join(', ')}` : ''),
            `Command: ${c.name}`
          )],
        });
      }
      const groups = {};
      for (const c of ctx.client.commandList) (groups[c.category] ??= []).push(`\`${c.name}\``);
      const e = new EmbedBuilder().setColor(COLOR).setTitle('Commands')
        .setDescription('Use `/command` or the prefix version. `/help <command>` shows details.');
      for (const [cat, list] of Object.entries(groups)) e.addFields({ name: LABELS[cat] || cat, value: list.join(' ').slice(0, 1024) });
      return ctx.reply({ embeds: [e] });
    },
  },
  {
    name: 'avatar',
    aliases: ['av', 'pfp'],
    description: "Show someone's avatar",
    options: [{ name: 'user', type: 'user', description: 'Whose avatar (default: you)' }],
    async execute(ctx) {
      const u = ctx.args.user || ctx.user;
      return ctx.reply({ embeds: [embed(null, `${u.username}'s avatar`).setImage(u.displayAvatarURL({ size: 1024 }))] });
    },
  },
  {
    name: 'userinfo',
    aliases: ['whois', 'ui'],
    description: 'Show info about a user',
    options: [{ name: 'user', type: 'user', description: 'Which user (default: you)' }],
    async execute(ctx) {
      const u = ctx.args.user || ctx.user;
      const m = await ctx.guild.members.fetch(u.id).catch(() => null);
      const e = embed(null, u.tag).setThumbnail(u.displayAvatarURL({ size: 256 })).addFields(
        { name: 'ID', value: u.id, inline: true },
        { name: 'Account created', value: ts(u.createdTimestamp), inline: true },
      );
      if (m) {
        e.addFields(
          { name: 'Joined server', value: ts(m.joinedTimestamp), inline: true },
          { name: 'Roles', value: m.roles.cache.filter(r => r.id !== ctx.guild.id).map(r => `${r}`).join(' ').slice(0, 1024) || 'None' },
        );
      }
      return ctx.reply({ embeds: [e] });
    },
  },
  {
    name: 'serverinfo',
    aliases: ['si'],
    description: 'Show info about this server',
    async execute(ctx) {
      const g = ctx.guild;
      const owner = await g.fetchOwner().catch(() => null);
      const e = embed(null, g.name).setThumbnail(g.iconURL({ size: 256 })).addFields(
        { name: 'Owner', value: owner ? `${owner}` : 'Unknown', inline: true },
        { name: 'Members', value: String(g.memberCount), inline: true },
        { name: 'Created', value: ts(g.createdTimestamp), inline: true },
        { name: 'Text channels', value: String(g.channels.cache.filter(c => c.type === ChannelType.GuildText).size), inline: true },
        { name: 'Voice channels', value: String(g.channels.cache.filter(c => c.type === ChannelType.GuildVoice).size), inline: true },
        { name: 'Roles', value: String(g.roles.cache.size), inline: true },
        { name: 'Boosts', value: String(g.premiumSubscriptionCount || 0), inline: true },
      );
      return ctx.reply({ embeds: [e] });
    },
  },
  {
    name: 'botinfo',
    aliases: ['stats', 'uptime'],
    description: 'Show bot stats and uptime',
    async execute(ctx) {
      const c = ctx.client;
      return ctx.reply({
        embeds: [embed(null, c.user.username).addFields(
          { name: 'Servers', value: String(c.guilds.cache.size), inline: true },
          { name: 'Commands', value: String(c.commandList.length), inline: true },
          { name: 'Uptime', value: formatDuration(c.uptime), inline: true },
          { name: 'Memory', value: `${(process.memoryUsage().rss / 1048576).toFixed(0)} MB`, inline: true },
        )],
      });
    },
  },
  {
    name: 'remind',
    aliases: ['reminder'],
    description: 'Set a reminder, e.g. 10m, 2h, 1d',
    options: [
      { name: 'time', type: 'string', description: 'In how long (10m, 2h, 1d)', required: true },
      { name: 'text', type: 'string', description: 'What to remind you about', required: true },
    ],
    async execute(ctx) {
      const ms = parseDuration(ctx.args.time);
      if (!ms) return ctx.error('Invalid time. Examples: `10m`, `2h`, `1d`, `1h30m`.');
      if (ms > 30 * 864e5) return ctx.error('Max reminder length is 30 days.');
      db.data.reminders.push({ userId: ctx.user.id, channelId: ctx.channel.id, text: ctx.args.text, at: Date.now() + ms });
      db.save();
      return ctx.reply(`⏰ I will remind you ${ts(Date.now() + ms)}: ${ctx.args.text}`);
    },
  },
];
