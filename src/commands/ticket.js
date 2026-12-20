const { ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, PermissionFlagsBits } = require('discord.js');
const db = require('../core/db');
const tickets = require('../core/tickets');
const { embed } = require('../core/utils');

const staffOnly = ctx =>
  ctx.member.permissions.has(PermissionFlagsBits.ManageChannels) ||
  ctx.member.roles.cache.has(db.guild(ctx.guild.id).ticket.supportRoleId);

module.exports = [
  {
    name: 'ticketsetup',
    description: 'Post the "Open a ticket" panel in this channel',
    permissions: 'ManageGuild',
    options: [
      { name: 'support_role', type: 'role', description: 'Role that can see and answer tickets' },
      { name: 'category', type: 'channel', description: 'Category where tickets are created' },
    ],
    async execute(ctx) {
      const cfg = db.guild(ctx.guild.id).ticket;
      if (ctx.args.support_role) cfg.supportRoleId = ctx.args.support_role.id;
      if (ctx.args.category) {
        if (ctx.args.category.type !== ChannelType.GuildCategory) return ctx.error('`category` must be a category, not a normal channel.');
        cfg.categoryId = ctx.args.category.id;
      }
      db.save();
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('ticket_open').setLabel('Open a ticket').setEmoji('🎫').setStyle(ButtonStyle.Primary)
      );
      await ctx.channel.send({
        embeds: [embed('Need help? Click the button below and a private channel will be created for you and our staff.', '🎫 Support')],
        components: [row],
      });
      return ctx.reply({ content: '✅ Ticket panel posted.', ephemeral: true });
    },
  },
  {
    name: 'ticketclose',
    aliases: ['close'],
    description: 'Close the current ticket',
    async execute(ctx) {
      if (!tickets.isTicket(ctx.channel)) return ctx.error('This is not a ticket channel.');
      if (!staffOnly(ctx) && tickets.ticketOwnerId(ctx.channel) !== ctx.user.id) return ctx.error('Only the ticket owner or staff can close this.');
      await ctx.reply('🔒 Closing…');
      return tickets.close(ctx.client, ctx.channel, ctx.user);
    },
  },
  {
    name: 'ticketadd',
    description: 'Add a user to this ticket',
    options: [{ name: 'user', type: 'user', description: 'Who to add', required: true }],
    async execute(ctx) {
      if (!tickets.isTicket(ctx.channel)) return ctx.error('This is not a ticket channel.');
      if (!staffOnly(ctx)) return ctx.error('Only staff can add people to tickets.');
      await ctx.channel.permissionOverwrites.edit(ctx.args.user.id, { ViewChannel: true, SendMessages: true, ReadMessageHistory: true });
      return ctx.reply(`✅ Added ${ctx.args.user} to the ticket.`);
    },
  },
  {
    name: 'ticketremove',
    description: 'Remove a user from this ticket',
    options: [{ name: 'user', type: 'user', description: 'Who to remove', required: true }],
    async execute(ctx) {
      if (!tickets.isTicket(ctx.channel)) return ctx.error('This is not a ticket channel.');
      if (!staffOnly(ctx)) return ctx.error('Only staff can remove people from tickets.');
      if (ctx.args.user.id === tickets.ticketOwnerId(ctx.channel)) return ctx.error('You cannot remove the ticket owner.');
      await ctx.channel.permissionOverwrites.delete(ctx.args.user.id);
      return ctx.reply(`✅ Removed ${ctx.args.user} from the ticket.`);
    },
  },
];
