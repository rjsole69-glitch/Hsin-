const { Events, PermissionFlagsBits, MessageFlags } = require('discord.js');
const { handleSlash } = require('../core/handler');
const giveaway = require('../core/giveaway');
const tickets = require('../core/tickets');
const db = require('../core/db');

module.exports = {
  name: Events.InteractionCreate,
  async execute(client, interaction) {
    try {
      if (interaction.isChatInputCommand()) return await handleSlash(client, interaction);

      if (interaction.isButton()) {
        // ---- giveaway enter / leave ----
        if (interaction.customId === 'gw_enter') {
          const g = db.data.giveaways[interaction.message.id];
          if (!g || g.ended) return interaction.reply({ content: 'This giveaway has ended.', flags: MessageFlags.Ephemeral });
          const i = g.entries.indexOf(interaction.user.id);
          if (i === -1) g.entries.push(interaction.user.id);
          else g.entries.splice(i, 1);
          db.save();
          await interaction.update({ components: [giveaway.enterRow(g.entries.length)] });
          return interaction.followUp({
            content: i === -1 ? '🎉 You entered the giveaway! Click again to leave.' : 'You left the giveaway.',
            flags: MessageFlags.Ephemeral,
          });
        }

        // ---- tickets ----
        if (interaction.customId === 'ticket_open') return await tickets.open(interaction);
        if (interaction.customId === 'ticket_close') {
          const ch = interaction.channel;
          if (!tickets.isTicket(ch)) return;
          const staff = interaction.member.permissions.has(PermissionFlagsBits.ManageChannels) ||
            interaction.member.roles.cache.has(db.guild(interaction.guild.id).ticket.supportRoleId);
          if (!staff && tickets.ticketOwnerId(ch) !== interaction.user.id) {
            return interaction.reply({ content: 'Only the ticket owner or staff can close this.', flags: MessageFlags.Ephemeral });
          }
          await interaction.deferUpdate();
          return tickets.close(client, ch, interaction.user);
        }
      }
    } catch (err) {
      console.error('Interaction error:', err);
      const payload = { content: '❌ Something went wrong.', flags: MessageFlags.Ephemeral };
      if (interaction.deferred || interaction.replied) interaction.followUp(payload).catch(() => {});
      else interaction.reply(payload).catch(() => {});
    }
  },
};
