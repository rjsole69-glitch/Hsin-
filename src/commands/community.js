const db = require('../core/db');
const { embed, truncate } = require('../core/utils');

const needed = lvl => 5 * lvl ** 2 + 50 * lvl + 100;
const NUMS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣'];

module.exports = [
  {
    name: 'suggest',
    description: 'Post a suggestion for the community to vote on',
    options: [{ name: 'idea', type: 'string', description: 'Your suggestion', required: true }],
    async execute(ctx) {
      const g = db.guild(ctx.guild.id);
      const ch = g.channels.suggestions ? await ctx.guild.channels.fetch(g.channels.suggestions).catch(() => null) : ctx.channel;
      if (!ch) return ctx.error('The suggestions channel no longer exists. An admin can reset it with `setchannel`.');
      const msg = await ch.send({
        embeds: [embed(truncate(ctx.args.idea, 3500), '💡 New suggestion').setAuthor({ name: ctx.user.tag, iconURL: ctx.user.displayAvatarURL() })],
        allowedMentions: { parse: [] },
      });
      await msg.react('👍');
      await msg.react('👎');
      return ctx.reply({ content: `✅ Suggestion posted in ${ch}.`, ephemeral: true });
    },
  },
  {
    name: 'poll',
    description: 'Create a poll. Separate options with | (up to 9)',
    options: [
      { name: 'question', type: 'string', description: 'Poll question', required: true },
      { name: 'options', type: 'string', description: 'Options separated by | (leave empty for yes/no)' },
    ],
    async execute(ctx) {
      const opts = (ctx.args.options || '').split('|').map(s => s.trim()).filter(Boolean).slice(0, 9);
      const yesNo = opts.length === 0;
      if (opts.length === 1) return ctx.error('Give at least 2 options, separated by `|`.');
      const body = yesNo ? 'React with 👍 or 👎' : opts.map((o, i) => `${NUMS[i]} ${o}`).join('\n');
      const msg = await ctx.send({
        embeds: [embed(body, `📊 ${truncate(ctx.args.question, 250)}`).setFooter({ text: `Poll by ${ctx.user.tag}` })],
        allowedMentions: { parse: [] },
      });
      if (yesNo) { await msg.react('👍'); await msg.react('👎'); }
      else for (let i = 0; i < opts.length; i++) await msg.react(NUMS[i]);
      return ctx.reply({ content: '✅ Poll created.', ephemeral: true });
    },
  },
  {
    name: 'rank',
    aliases: ['level', 'xp'],
    description: 'Show your level and XP',
    options: [{ name: 'user', type: 'user', description: 'Whose rank (default: you)' }],
    async execute(ctx) {
      const u = ctx.args.user || ctx.user;
      const g = db.guild(ctx.guild.id);
      const d = g.xp[u.id] || { xp: 0, level: 0 };
      const sorted = Object.entries(g.xp).sort((a, b) => b[1].level - a[1].level || b[1].xp - a[1].xp);
      const pos = sorted.findIndex(([id]) => id === u.id) + 1;
      const need = needed(d.level);
      const filled = Math.round((d.xp / need) * 10);
      const bar = '█'.repeat(filled) + '░'.repeat(10 - filled);
      return ctx.reply({
        embeds: [embed(`Level **${d.level}** • Rank **${pos ? `#${pos}` : 'unranked'}**\n\`${bar}\` ${d.xp}/${need} XP`, u.username).setThumbnail(u.displayAvatarURL())],
      });
    },
  },
  {
    name: 'leaderboard',
    aliases: ['lb', 'top'],
    description: 'Top 10 most active members',
    async execute(ctx) {
      const sorted = Object.entries(db.guild(ctx.guild.id).xp)
        .sort((a, b) => b[1].level - a[1].level || b[1].xp - a[1].xp).slice(0, 10);
      if (!sorted.length) return ctx.reply('Nobody has any XP yet. Start chatting!');
      const medals = ['🥇', '🥈', '🥉'];
      const lines = sorted.map(([id, d], i) => `${medals[i] || `**${i + 1}.**`} <@${id}> — level ${d.level} (${d.xp} XP)`);
      return ctx.reply({ embeds: [embed(lines.join('\n'), '🏆 Leaderboard')], allowedMentions: { parse: [] } });
    },
  },
];
