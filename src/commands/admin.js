const db = require('../core/db');
const { embed } = require('../core/utils');

const NO_PINGS = { allowedMentions: { parse: [] } };

module.exports = [
  {
    name: 'setprefix',
    description: 'Change the prefix for prefix commands',
    permissions: 'ManageGuild',
    options: [{ name: 'prefix', type: 'string', description: 'New prefix (1-5 characters)', required: true }],
    async execute(ctx) {
      const p = ctx.args.prefix.trim();
      if (p.length < 1 || p.length > 5 || /\s/.test(p)) return ctx.error('Prefix must be 1-5 characters with no spaces.');
      db.guild(ctx.guild.id).prefix = p;
      db.save();
      return ctx.reply(`✅ Prefix is now \`${p}\`. Slash commands always work.`);
    },
  },
  {
    name: 'setchannel',
    description: 'Set a special channel: welcome, suggestions, modlog or ticketlog',
    permissions: 'ManageGuild',
    options: [
      { name: 'type', type: 'string', description: 'Which channel type', required: true, choices: ['welcome', 'suggestions', 'modlog', 'ticketlog'] },
      { name: 'channel', type: 'channel', description: 'The channel (leave empty to turn off)' },
    ],
    async execute(ctx) {
      const g = db.guild(ctx.guild.id);
      const { type, channel } = ctx.args;
      if (!channel) {
        delete g.channels[type];
        db.save();
        return ctx.reply(`✅ \`${type}\` channel turned off.`);
      }
      if (!channel.isTextBased()) return ctx.error('Pick a text channel.');
      g.channels[type] = channel.id;
      db.save();
      return ctx.reply(`✅ \`${type}\` channel set to ${channel}.`);
    },
  },
  {
    name: 'say',
    description: 'Make the bot say something',
    permissions: 'ManageMessages',
    options: [{ name: 'message', type: 'string', description: 'What to say', required: true }],
    async execute(ctx) {
      await ctx.channel.send({ content: ctx.args.message, ...NO_PINGS });
      return ctx.reply({ content: '✅ Sent.', ephemeral: true });
    },
  },
  {
    name: 'announce',
    description: 'Post an announcement embed in a channel',
    permissions: 'ManageGuild',
    options: [
      { name: 'channel', type: 'channel', description: 'Announcement channel', required: true },
      { name: 'message', type: 'string', description: 'Announcement text', required: true },
    ],
    async execute(ctx) {
      const ch = ctx.args.channel;
      if (!ch.isTextBased()) return ctx.error('Pick a text channel.');
      await ch.send({ embeds: [embed(ctx.args.message, '📢 Announcement').setFooter({ text: `By ${ctx.user.tag}` })], ...NO_PINGS });
      return ctx.reply({ content: `✅ Sent to ${ch}.`, ephemeral: true });
    },
  },
  {
    name: 'embed',
    description: 'Send a custom embed (title | description)',
    permissions: 'ManageMessages',
    options: [
      { name: 'title', type: 'string', description: 'Embed title', required: true },
      { name: 'description', type: 'string', description: 'Embed description' },
    ],
    async execute(ctx) {
      await ctx.channel.send({ embeds: [embed(ctx.args.description || null, ctx.args.title)], ...NO_PINGS });
      return ctx.reply({ content: '✅ Sent.', ephemeral: true });
    },
  },
  {
    name: 'role',
    description: 'Add or remove a role from a member',
    permissions: 'ManageRoles',
    options: [
      { name: 'action', type: 'string', description: 'add or remove', required: true, choices: ['add', 'remove'] },
      { name: 'user', type: 'user', description: 'Member', required: true },
      { name: 'role', type: 'role', description: 'Role', required: true },
    ],
    async execute(ctx) {
      const member = await ctx.getMember('user');
      const role = ctx.args.role;
      if (!member) return ctx.error('That user is not in this server.');
      if (role.position >= ctx.guild.members.me.roles.highest.position) return ctx.error('That role is higher than (or equal to) my highest role.');
      if (ctx.member.id !== ctx.guild.ownerId && role.position >= ctx.member.roles.highest.position) return ctx.error('That role is higher than your highest role.');
      if (ctx.args.action === 'add') await member.roles.add(role);
      else await member.roles.remove(role);
      return ctx.reply({ content: `✅ ${ctx.args.action === 'add' ? 'Added' : 'Removed'} **${role.name}** ${ctx.args.action === 'add' ? 'to' : 'from'} ${member}.`, ...NO_PINGS });
    },
  },
  {
    name: 'nick',
    description: "Change a member's nickname",
    permissions: 'ManageNicknames',
    options: [
      { name: 'user', type: 'user', description: 'Member', required: true },
      { name: 'nickname', type: 'string', description: 'New nickname (empty = reset)' },
    ],
    async execute(ctx) {
      const member = await ctx.getMember('user');
      if (!member) return ctx.error('That user is not in this server.');
      if (!member.manageable) return ctx.error('I cannot change that member\'s nickname.');
      await member.setNickname(ctx.args.nickname || null);
      return ctx.reply(`✅ Nickname ${ctx.args.nickname ? `set to **${ctx.args.nickname}**` : 'reset'}.`);
    },
  },
];
