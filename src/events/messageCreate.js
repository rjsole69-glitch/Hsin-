const { Events, EmbedBuilder } = require('discord.js');
const { handlePrefix, getPrefix } = require('../core/handler');
const db = require('../core/db');
const { owners, COLOR, pick } = require('../core/utils');

const xpCooldown = new Map();
const needed = lvl => 5 * lvl ** 2 + 50 * lvl + 100; // XP to go from lvl -> lvl+1

// ---------- DM relay ----------
async function handleDM(client, message) {
  const ownerIds = owners();
  const isOwner = ownerIds.includes(message.author.id);

  // Owner replies (Discord "Reply") to a forwarded message -> goes to that user
  if (isOwner) {
    if (!message.reference) return;
    const ref = await message.fetchReference().catch(() => null);
    const footer = ref?.author.id === client.user.id ? ref.embeds[0]?.footer?.text : null;
    const userId = footer?.match(/ID:\s*(\d{15,21})/)?.[1];
    if (!userId) return;
    const user = await client.users.fetch(userId).catch(() => null);
    if (!user) return message.reply('❌ Could not find that user.');
    try {
      await user.send({
        content: message.content || undefined,
        files: [...message.attachments.values()].map(a => a.url),
      });
      await message.react('✅');
    } catch {
      await message.reply('❌ Could not DM that user (their DMs may be closed).');
    }
    return;
  }

  // Normal user DMs the bot -> forward to owner(s)
  const e = new EmbedBuilder()
    .setColor(COLOR)
    .setAuthor({ name: `${message.author.tag}`, iconURL: message.author.displayAvatarURL() })
    .setDescription(message.content || '*(no text)*')
    .setFooter({ text: `ID: ${message.author.id}` })
    .setTimestamp();
  if (message.attachments.size) {
    e.addFields({ name: 'Attachments', value: message.attachments.map(a => a.url).join('\n').slice(0, 1024) });
  }
  let delivered = false;
  for (const id of ownerIds) {
    const owner = await client.users.fetch(id).catch(() => null);
    if (owner && (await owner.send({ content: '📩 **New DM** (reply to this message to answer)', embeds: [e] }).then(() => true).catch(() => false))) {
      delivered = true;
    }
  }
  if (delivered) message.react('✅').catch(() => {});
}

module.exports = {
  name: Events.MessageCreate,
  async execute(client, message) {
    if (message.author.bot) return;
    if (message.partial) await message.fetch().catch(() => {});

    if (!message.guild) return handleDM(client, message);

    const g = db.guild(message.guild.id);

    // ---- XP / levels ----
    const key = `${message.guild.id}:${message.author.id}`;
    if (Date.now() - (xpCooldown.get(key) || 0) > 60_000) {
      xpCooldown.set(key, Date.now());
      const u = (g.xp[message.author.id] ??= { xp: 0, level: 0 });
      u.xp += 15 + Math.floor(Math.random() * 11);
      if (u.xp >= needed(u.level)) {
        u.xp -= needed(u.level);
        u.level++;
        message.channel.send(`🎉 ${message.author} reached **level ${u.level}**!`).catch(() => {});
      }
      db.save();
    }

    // ---- prefix commands ----
    const prefix = getPrefix(message.guild.id);
    if (message.content.startsWith(prefix)) {
      if (await handlePrefix(client, message, prefix)) return;
    }

    // ---- auto responder ----
    const text = message.content.toLowerCase().trim();
    if (!text) return;
    const hits = g.autoresponders.filter(a => (a.mode === 'exact' ? text === a.trigger : text.includes(a.trigger)));
    if (hits.length) {
      const hit = pick(hits);
      message.reply({ content: hit.response, allowedMentions: { parse: [], repliedUser: false } }).catch(() => {});
    }
  },
};
