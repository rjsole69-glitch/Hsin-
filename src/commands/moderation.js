const { PermissionFlagsBits, ChannelType } = require('discord.js');
const db = require('../core/db');
const { embed, parseDuration, formatDuration, truncate, ts } = require('../core/utils');

async function modlog(ctx, action, target, reason, extra = '') {
  const id = db.guild(ctx.guild.id).channels.modlog;
  if (!id) return;
  const ch = await ctx.guild.channels.fetch(id).catch(() => null);
  ch?.send({
    embeds: [embed(`**User:** ${target} (${target.id})\n**Moderator:** ${ctx.user}\n**Reason:** ${reason}${extra}`, `🛡️ ${action}`)],
    allowedMentions: { parse: [] },
  }).catch(() => {});
}

// Returns an error string if the moderator/bot cannot act on this member
function cannotModerate(ctx, member) {
  if (!member) return null; // not in server (fine for ban by ID)
  if (member.id === ctx.user.id) return 'You cannot do that to yourself.';
  if (member.id === ctx.guild.ownerId) return 'You cannot do that to the server owner.';
  if (member.id === ctx.client.user.id) return 'Nice try.';
  if (ctx.user.id !== ctx.guild.ownerId && member.roles.highest.position >= ctx.member.roles.highest.position) {
    return 'That member has a role equal to or higher than yours.';
  }
  return null;
}

const dm = (user, text) => user.send(text).catch(() => {});
const R = reason => reason || 'No reason provided';

const userOpt = { name: 'user', type: 'user', description: 'The member', required: true };
const reasonOpt = { name: 'reason', type: 'string', description: 'Reason' };

module.exports = [
  {
    name: 'kick',
    description: 'Kick a member',
    permissions: 'KickMembers',
    options: [userOpt, reasonOpt],
    async execute(ctx) {
      const member = await ctx.getMember('user');
      if (!member) return ctx.error('That user is not in this server.');
      const err = cannotModerate(ctx, member);
      if (err) return ctx.error(err);
      if (!member.kickable) return ctx.error('I cannot kick that member (my role is too low).');
      const reason = R(ctx.args.reason);
      await dm(member.user, `You were kicked from **${ctx.guild.name}**. Reason: ${reason}`);
      await member.kick(`${ctx.user.tag}: ${reason}`);
      await modlog(ctx, 'Kick', member.user, reason);
      return ctx.reply(`👢 Kicked **${member.user.tag}**. Reason: ${reason}`);
    },
  },
  {
    name: 'ban',
    description: 'Ban a member (works for users not in the server too)',
    permissions: 'BanMembers',
    options: [userOpt, reasonOpt],
    async execute(ctx) {
      const user = ctx.args.user;
      const member = await ctx.getMember('user');
      const err = cannotModerate(ctx, member);
      if (err) return ctx.error(err);
      if (member && !member.bannable) return ctx.error('I cannot ban that member (my role is too low).');
      const reason = R(ctx.args.reason);
      if (member) await dm(user, `You were banned from **${ctx.guild.name}**. Reason: ${reason}`);
      await ctx.guild.members.ban(user, { reason: `${ctx.user.tag}: ${reason}` });
      await modlog(ctx, 'Ban', user, reason);
      return ctx.reply(`🔨 Banned **${user.tag}**. Reason: ${reason}`);
    },
  },
  {
    name: 'unban',
    description: 'Unban a user',
    permissions: 'BanMembers',
    options: [userOpt, reasonOpt],
    async execute(ctx) {
      const user = ctx.args.user;
      const ban = await ctx.guild.bans.fetch(user.id).catch(() => null);
      if (!ban) return ctx.error('That user is not banned.');
      await ctx.guild.members.unban(user, `${ctx.user.tag}: ${R(ctx.args.reason)}`);
      await modlog(ctx, 'Unban', user, R(ctx.args.reason));
      return ctx.reply(`✅ Unbanned **${user.tag}**.`);
    },
  },
  {
    name: 'timeout',
    aliases: ['mute'],
    description: 'Timeout (mute) a member, e.g. 10m, 2h, 1d',
    permissions: 'ModerateMembers',
    options: [userOpt, { name: 'duration', type: 'string', description: '10m, 2h, 1d (max 28d)', required: true }, reasonOpt],
    async execute(ctx) {
      const member = await ctx.getMember('user');
      if (!member) return ctx.error('That user is not in this server.');
      const err = cannotModerate(ctx, member);
      if (err) return ctx.error(err);
      if (!member.moderatable) return ctx.error('I cannot timeout that member (my role is too low).');
      const ms = parseDuration(ctx.args.duration);
      if (!ms) return ctx.error('Invalid duration. Examples: `10m`, `2h`, `1d`.');
      if (ms > 28 * 864e5) return ctx.error('Maximum timeout is 28 days.');
      const reason = R(ctx.args.reason);
      await member.timeout(ms, `${ctx.user.tag}: ${reason}`);
      await dm(member.user, `You were timed out in **${ctx.guild.name}** for ${formatDuration(ms)}. Reason: ${reason}`);
      await modlog(ctx, 'Timeout', member.user, reason, `\n**Duration:** ${formatDuration(ms)}`);
      return ctx.reply(`🔇 Timed out **${member.user.tag}** for ${formatDuration(ms)}. Reason: ${reason}`);
    },
  },
  {
    name: 'untimeout',
    aliases: ['unmute'],
    description: 'Remove a timeout from a member',
    permissions: 'ModerateMembers',
    options: [userOpt],
    async execute(ctx) {
      const member = await ctx.getMember('user');
      if (!member) return ctx.error('That user is not in this server.');
      await member.timeout(null);
      await modlog(ctx, 'Untimeout', member.user, 'Timeout removed');
      return ctx.reply(`🔊 Removed the timeout from **${member.user.tag}**.`);
    },
  },
  {
    name: 'warn',
    description: 'Warn a member',
    permissions: 'ModerateMembers',
    options: [userOpt, reasonOpt],
    async execute(ctx) {
      const member = await ctx.getMember('user');
      if (!member) return ctx.error('That user is not in this server.');
      const err = cannotModerate(ctx, member);
      if (err) return ctx.error(err);
      const g = db.guild(ctx.guild.id);
      const list = (g.warnings[member.id] ??= []);
      const reason = R(ctx.args.reason);
      list.push({ reason: truncate(reason, 300), mod: ctx.user.id, at: Date.now() });
      db.save();
      await dm(member.user, `You were warned in **${ctx.guild.name}**. Reason: ${reason}`);
      await modlog(ctx, 'Warn', member.user, reason, `\n**Total warnings:** ${list.length}`);
      return ctx.reply(`⚠️ Warned **${member.user.tag}** (${list.length} total). Reason: ${reason}`);
    },
  },
  {
    name: 'warnings',
    aliases: ['warns'],
    description: "Show a member's warnings",
    permissions: 'ModerateMembers',
    options: [userOpt],
    async execute(ctx) {
      const list = db.guild(ctx.guild.id).warnings[ctx.args.user.id] || [];
      if (!list.length) return ctx.reply(`**${ctx.args.user.tag}** has no warnings.`);
      const lines = list.slice(-15).map((w, i) => `**${i + 1}.** ${w.reason} — <@${w.mod}> ${ts(w.at)}`);
      return ctx.reply({ embeds: [embed(lines.join('\n'), `Warnings for ${ctx.args.user.tag} (${list.length})`)], allowedMentions: { parse: [] } });
    },
  },
  {
    name: 'clearwarns',
    description: "Clear all of a member's warnings",
    permissions: 'ModerateMembers',
    options: [userOpt],
    async execute(ctx) {
      delete db.guild(ctx.guild.id).warnings[ctx.args.user.id];
      db.save();
      return ctx.reply(`🧹 Cleared warnings for **${ctx.args.user.tag}**.`);
    },
  },
  {
    name: 'purge',
    aliases: ['clear'],
    description: 'Delete recent messages (1-100, newer than 14 days)',
    permissions: 'ManageMessages',
    options: [
      { name: 'amount', type: 'integer', description: 'How many messages', required: true, min: 1, max: 100 },
      { name: 'user', type: 'user', description: 'Only delete messages from this user' },
    ],
    async execute(ctx) {
      if (!ctx.isSlash) await ctx.source.delete().catch(() => {}); // remove the command message
      let msgs = await ctx.channel.messages.fetch({ limit: 100 });
      if (ctx.args.user) msgs = msgs.filter(m => m.author.id === ctx.args.user.id);
      const toDelete = [...msgs.values()].slice(0, ctx.args.amount);
      const done = await ctx.channel.bulkDelete(toDelete, true);
      if (ctx.isSlash) return ctx.reply({ content: `🧹 Deleted **${done.size}** messages.`, ephemeral: true });
      // prefix mode: the command message is gone, so send a plain message and remove it shortly after
      const sent = await ctx.send(`🧹 Deleted **${done.size}** messages.`);
      setTimeout(() => sent.delete().catch(() => {}), 4000);
    },
  },
  {
    name: 'slowmode',
    description: 'Set slowmode for this channel in seconds (0 = off)',
    permissions: 'ManageChannels',
    options: [{ name: 'seconds', type: 'integer', description: '0 to 21600', required: true, min: 0, max: 21600 }],
    async execute(ctx) {
      await ctx.channel.setRateLimitPerUser(ctx.args.seconds);
      return ctx.reply(ctx.args.seconds ? `🐌 Slowmode set to **${ctx.args.seconds}s**.` : '✅ Slowmode turned off.');
    },
  },
  {
    name: 'lock',
    description: 'Stop @everyone from sending messages in this channel',
    permissions: 'ManageChannels',
    async execute(ctx) {
      if (ctx.channel.type !== ChannelType.GuildText) return ctx.error('Use this in a text channel.');
      await ctx.channel.permissionOverwrites.edit(ctx.guild.roles.everyone, { SendMessages: false });
      return ctx.reply('🔒 Channel locked.');
    },
  },
  {
    name: 'unlock',
    description: 'Let @everyone send messages in this channel again',
    permissions: 'ManageChannels',
    async execute(ctx) {
      if (ctx.channel.type !== ChannelType.GuildText) return ctx.error('Use this in a text channel.');
      await ctx.channel.permissionOverwrites.edit(ctx.guild.roles.everyone, { SendMessages: null });
      return ctx.reply('🔓 Channel unlocked.');
    },
  },
];
