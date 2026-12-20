const db = require('../core/db');
const { embed } = require('../core/utils');
const { fill } = require('../events/guildMemberAdd');

module.exports = [
  {
    name: 'setwelcome',
    description: 'Set the welcome channel and message ({user} {username} {server} {count})',
    permissions: 'ManageGuild',
    options: [
      { name: 'channel', type: 'channel', description: 'Welcome channel', required: true },
      { name: 'message', type: 'string', description: 'Welcome text. Use {user} {username} {server} {count}' },
    ],
    async execute(ctx) {
      const g = db.guild(ctx.guild.id);
      if (!ctx.args.channel.isTextBased()) return ctx.error('Pick a text channel.');
      g.channels.welcome = ctx.args.channel.id;
      if (ctx.args.message) g.welcome.message = ctx.args.message;
      db.save();
      return ctx.reply(`✅ Welcome messages will go to ${ctx.args.channel}. Test it with \`welcometest\`.`);
    },
  },
  {
    name: 'welcometest',
    description: 'Preview the welcome message',
    permissions: 'ManageGuild',
    async execute(ctx) {
      const g = db.guild(ctx.guild.id);
      return ctx.reply({ embeds: [embed(fill(g.welcome.message, ctx.member), '👋 Welcome!').setThumbnail(ctx.user.displayAvatarURL())] });
    },
  },
  {
    name: 'welcomeoff',
    description: 'Turn off welcome messages',
    permissions: 'ManageGuild',
    async execute(ctx) {
      delete db.guild(ctx.guild.id).channels.welcome;
      db.save();
      return ctx.reply('✅ Welcome messages turned off.');
    },
  },
  {
    name: 'autorole',
    description: 'Give new members a role automatically (omit role to turn off)',
    permissions: 'ManageRoles',
    options: [{ name: 'role', type: 'role', description: 'Role for new members' }],
    async execute(ctx) {
      const g = db.guild(ctx.guild.id);
      const role = ctx.args.role;
      if (!role) {
        g.autorole = null;
        db.save();
        return ctx.reply('✅ Auto role turned off.');
      }
      if (role.position >= ctx.guild.members.me.roles.highest.position) return ctx.error('That role is higher than my highest role, so I cannot assign it.');
      g.autorole = role.id;
      db.save();
      return ctx.reply({ content: `✅ New members will get **${role.name}**.`, allowedMentions: { parse: [] } });
    },
  },
];
