// Copy emojis and stickers from other servers into this one.
const { StickerFormatType } = require('discord.js');

const EMOJI_RE = /<(a?):(\w{2,32}):(\d{15,21})>/g;

module.exports = [
  {
    name: 'stealemoji',
    aliases: ['steal', 'addemoji'],
    description: 'Copy custom emoji(s) into this server (paste them, or an image link + name)',
    permissions: 'ManageGuildExpressions',
    options: [{ name: 'emojis', type: 'string', description: 'Emoji(s) to steal, or an image URL', required: true }],
    async execute(ctx) {
      const input = ctx.args.emojis;
      const found = [...input.matchAll(EMOJI_RE)].map(m => ({ animated: !!m[1], name: m[2], url: `https://cdn.discordapp.com/emojis/${m[3]}.${m[1] ? 'gif' : 'png'}?size=128` }));

      // Fallback: a direct image URL (optionally followed by a name)
      if (!found.length) {
        const [url, name] = input.split(/\s+/);
        if (/^https?:\/\/\S+\.(png|jpe?g|gif|webp)(\?\S*)?$/i.test(url)) {
          found.push({ name: (name || 'stolen_emoji').replace(/\W/g, '_').slice(0, 32).padEnd(2, '_'), url });
        }
      }
      if (!found.length) return ctx.error('I found no custom emojis. Paste emoji(s) from another server (Nitro/bot needed to see them) or an image URL.');
      if (found.length > 10) found.length = 10;

      await ctx.defer();
      const added = [], failed = [];
      for (const e of found) {
        try {
          const created = await ctx.guild.emojis.create({ attachment: e.url, name: e.name, reason: `Stolen by ${ctx.user.tag}` });
          added.push(`${created}`);
        } catch (err) {
          failed.push(`\`${e.name}\` (${String(err.message).slice(0, 60)})`);
        }
      }
      return ctx.reply(
        (added.length ? `✅ Added: ${added.join(' ')}\n` : '') + (failed.length ? `❌ Failed: ${failed.join(', ')}\n(Server may be out of emoji slots.)` : '')
      );
    },
  },
  {
    name: 'stealsticker',
    description: 'Copy a sticker into this server. Reply to a sticker message (prefix) or give its message ID (slash)',
    permissions: 'ManageGuildExpressions',
    options: [{ name: 'message_id', type: 'string', description: 'ID of a message in this channel that has the sticker' }],
    async execute(ctx) {
      await ctx.defer();
      let msg = null;
      if (!ctx.isSlash && ctx.source.reference?.messageId) msg = await ctx.source.fetchReference().catch(() => null);
      if (!msg && ctx.args.message_id) msg = await ctx.channel.messages.fetch(ctx.args.message_id.trim()).catch(() => null);
      if (!msg) return ctx.error('Reply to a message with a sticker (prefix: `!stealsticker`), or pass its message ID (slash).');

      const partial = msg.stickers.first();
      if (!partial) return ctx.error('That message has no sticker.');
      const sticker = await partial.fetch().catch(() => partial);
      if (sticker.format === StickerFormatType.Lottie) return ctx.error('Lottie (animated vector) stickers cannot be copied.');
      if (ctx.guild.stickers.cache.has(sticker.id)) return ctx.error('That sticker is already from this server.');

      const created = await ctx.guild.stickers.create({
        file: sticker.url,
        name: sticker.name.slice(0, 30).padEnd(2, '_'),
        tags: (sticker.tags || 'stolen').slice(0, 200),
        description: sticker.description || undefined,
        reason: `Stolen by ${ctx.user.tag}`,
      });
      return ctx.reply(`✅ Added sticker **${created.name}** to this server.`);
    },
  },
];
