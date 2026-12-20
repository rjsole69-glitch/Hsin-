// Bot owner only: DM any member through the bot.
// When they reply to the bot in DM, the bot forwards it to the owner(s) (see events/messageCreate.js).
// The owner can answer by using Discord's "Reply" on the forwarded message.
const { EmbedBuilder } = require('discord.js');
const { COLOR } = require('../core/utils');

module.exports = [
  {
    name: 'dm',
    description: 'Send a direct message to a member through the bot (owner only)',
    ownerOnly: true,
    options: [
      { name: 'user', type: 'user', description: 'Who to DM', required: true },
      { name: 'message', type: 'string', description: 'Message to send', required: true },
    ],
    async execute(ctx) {
      const user = ctx.args.user;
      if (user.bot) return ctx.error('You cannot DM a bot.');
      const e = new EmbedBuilder()
        .setColor(COLOR)
        .setDescription(ctx.args.message)
        .setFooter({ text: `Message from the staff of ${ctx.guild.name} • reply here and it will reach them` });
      try {
        await user.send({ embeds: [e] });
      } catch {
        return ctx.error('I could not DM that user. Their DMs are probably closed.');
      }
      return ctx.reply({ content: `✅ DM sent to **${user.tag}**. When they reply, I will forward it to you.`, ephemeral: true });
    },
  },
];
