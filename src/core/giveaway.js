const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const db = require('./db');
const { COLOR, shuffle, ts } = require('./utils');

function enterRow(count, disabled = false) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('gw_enter').setLabel(`Enter (${count})`).setEmoji('🎉').setStyle(ButtonStyle.Primary).setDisabled(disabled)
  );
}

function giveawayEmbed(g, ended = false) {
  const e = new EmbedBuilder()
    .setColor(ended ? 0x747f8d : COLOR)
    .setTitle(`🎁 ${g.prize}`)
    .setDescription(
      ended
        ? `**Ended**\nWinner${g.winnerIds.length === 1 ? '' : 's'}: ${g.winnerIds.length ? g.winnerIds.map(id => `<@${id}>`).join(', ') : 'nobody entered 😢'}\nHosted by <@${g.hostId}>`
        : `Click the button to enter!\nEnds: ${ts(g.endsAt)} (${ts(g.endsAt, 'f')})\nWinners: **${g.winners}**\nHosted by <@${g.hostId}>`
    );
  return e;
}

async function fetchMessage(client, g) {
  const channel = await client.channels.fetch(g.channelId).catch(() => null);
  if (!channel) return { channel: null, message: null };
  const message = await channel.messages.fetch(g.messageId).catch(() => null);
  return { channel, message };
}

/** Ends a giveaway (or rerolls it if it already ended). Returns the winner ids. */
async function finish(client, messageId, { reroll = false, count } = {}) {
  const g = db.data.giveaways[messageId];
  if (!g) return null;
  if (g.ended && !reroll) return g.winnerIds;

  const n = count || g.winners;
  g.winnerIds = shuffle(g.entries).slice(0, n);
  g.ended = true;
  db.save();

  const { channel, message } = await fetchMessage(client, g);
  if (message) await message.edit({ embeds: [giveawayEmbed(g, true)], components: [enterRow(g.entries.length, true)] }).catch(() => {});
  if (channel) {
    await channel.send(
      g.winnerIds.length
        ? `🎉 ${reroll ? 'New winner' : 'Congratulations'} ${g.winnerIds.map(id => `<@${id}>`).join(', ')}! You won **${g.prize}**!`
        : `No valid entries for **${g.prize}**.`
    ).catch(() => {});
  }
  return g.winnerIds;
}

module.exports = { enterRow, giveawayEmbed, finish };
