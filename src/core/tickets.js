const {
  ChannelType, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder, MessageFlags,
} = require('discord.js');
const db = require('./db');
const { embed, sleep } = require('./utils');

const isTicket = ch => ch?.topic?.startsWith('ticket:');
const ticketOwnerId = ch => ch.topic.split(':')[1];

async function open(interaction) {
  const { guild, user } = interaction;
  const cfg = db.guild(guild.id).ticket;
  const existing = guild.channels.cache.find(c => c.topic === `ticket:${user.id}`);
  if (existing) return interaction.reply({ content: `You already have a ticket: ${existing}`, flags: MessageFlags.Ephemeral });

  cfg.counter++;
  db.save();
  const name = `ticket-${String(cfg.counter).padStart(4, '0')}`;
  const overwrites = [
    { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    { id: user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles] },
    { id: guild.members.me.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ReadMessageHistory] },
  ];
  if (cfg.supportRoleId) {
    overwrites.push({ id: cfg.supportRoleId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles] });
  }
  const channel = await guild.channels.create({
    name,
    type: ChannelType.GuildText,
    parent: cfg.categoryId || null,
    topic: `ticket:${user.id}`,
    permissionOverwrites: overwrites,
  });
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('ticket_close').setLabel('Close ticket').setEmoji('🔒').setStyle(ButtonStyle.Danger)
  );
  await channel.send({
    content: `${user}${cfg.supportRoleId ? ` <@&${cfg.supportRoleId}>` : ''}`,
    embeds: [embed(`Hi ${user}, support will be with you shortly.\nDescribe your problem below.`, '🎫 Ticket opened')],
    components: [row],
  });
  return interaction.reply({ content: `Your ticket is ready: ${channel}`, flags: MessageFlags.Ephemeral });
}

/** Saves a text transcript to the ticket-log channel (if set), then deletes the channel. */
async function close(client, channel, closedBy) {
  const g = db.guild(channel.guild.id);
  const msgs = await channel.messages.fetch({ limit: 100 }).catch(() => null);
  if (msgs && g.channels.ticketlog) {
    const log = await channel.guild.channels.fetch(g.channels.ticketlog).catch(() => null);
    if (log) {
      const text = [...msgs.values()].reverse()
        .map(m => `[${m.createdAt.toISOString()}] ${m.author.tag}: ${m.content}${m.attachments.size ? ' ' + m.attachments.map(a => a.url).join(' ') : ''}`)
        .join('\n');
      await log.send({
        content: `🎫 **${channel.name}** closed by ${closedBy} (owner: <@${ticketOwnerId(channel)}>)`,
        files: [new AttachmentBuilder(Buffer.from(text || 'empty', 'utf8'), { name: `${channel.name}.txt` })],
      }).catch(() => {});
    }
  }
  await channel.send('🔒 Closing this ticket in 5 seconds…').catch(() => {});
  await sleep(5000);
  await channel.delete(`Ticket closed by ${closedBy.tag || closedBy}`).catch(() => {});
}

module.exports = { open, close, isTicket, ticketOwnerId };
