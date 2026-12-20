// Music powered by DisTube (YouTube + yt-dlp supported sites, direct links).
const { embed } = require('../core/utils');

function needQueue(ctx) {
  const vc = ctx.member.voice?.channel;
  if (!vc) throw new Error('Join a voice channel first.');
  const queue = ctx.client.distube.getQueue(ctx.guild);
  if (!queue) throw new Error('Nothing is playing right now.');
  const botVC = ctx.guild.members.me.voice.channel;
  if (botVC && botVC.id !== vc.id) throw new Error(`Join ${botVC} to control the music.`);
  return queue;
}

module.exports = [
  {
    name: 'play',
    aliases: ['p'],
    description: 'Play a song from a name or link',
    options: [{ name: 'query', type: 'string', description: 'Song name or URL', required: true }],
    async execute(ctx) {
      const vc = ctx.member.voice?.channel;
      if (!vc) return ctx.error('Join a voice channel first.');
      await ctx.defer();
      try {
        await ctx.client.distube.play(vc, ctx.args.query, { member: ctx.member, textChannel: ctx.channel });
      } catch (e) {
        return ctx.error(`Could not play that: ${String(e.message).slice(0, 200)}`);
      }
      return ctx.reply('🔎 Got it!');
    },
  },
  {
    name: 'pause',
    description: 'Pause the music',
    async execute(ctx) { const q = needQueue(ctx); q.pause(); return ctx.reply('⏸️ Paused.'); },
  },
  {
    name: 'resume',
    description: 'Resume the music',
    async execute(ctx) { const q = needQueue(ctx); q.resume(); return ctx.reply('▶️ Resumed.'); },
  },
  {
    name: 'skip',
    aliases: ['next'],
    description: 'Skip the current song',
    async execute(ctx) {
      const q = needQueue(ctx);
      if (q.songs.length <= 1) { await q.stop(); return ctx.reply('⏭️ Skipped. Queue is empty, leaving.'); }
      await q.skip();
      return ctx.reply('⏭️ Skipped.');
    },
  },
  {
    name: 'previous',
    aliases: ['back'],
    description: 'Play the previous song',
    async execute(ctx) { const q = needQueue(ctx); await q.previous(); return ctx.reply('⏮️ Going back.'); },
  },
  {
    name: 'stop',
    aliases: ['leave', 'disconnect'],
    description: 'Stop the music and leave the voice channel',
    async execute(ctx) { const q = needQueue(ctx); await q.stop(); return ctx.reply('⏹️ Stopped.'); },
  },
  {
    name: 'queue',
    aliases: ['q'],
    description: 'Show the music queue',
    async execute(ctx) {
      const q = needQueue(ctx);
      const lines = q.songs.slice(0, 15).map((s, i) => `${i === 0 ? '▶️' : `**${i}.**`} [${s.name}](${s.url}) \`${s.formattedDuration}\``);
      const more = q.songs.length > 15 ? `\n…and ${q.songs.length - 15} more` : '';
      return ctx.reply({ embeds: [embed(lines.join('\n') + more, `Queue • ${q.songs.length} songs • ${q.formattedDuration}`)] });
    },
  },
  {
    name: 'nowplaying',
    aliases: ['np'],
    description: 'Show the current song',
    async execute(ctx) {
      const q = needQueue(ctx);
      const s = q.songs[0];
      const e = embed(`[${s.name}](${s.url})\n\`${q.formattedCurrentTime} / ${s.formattedDuration}\` • Volume ${q.volume}% • Loop: ${['off', 'song', 'queue'][q.repeatMode]}`, '🎶 Now playing');
      if (s.thumbnail) e.setThumbnail(s.thumbnail);
      return ctx.reply({ embeds: [e] });
    },
  },
  {
    name: 'volume',
    aliases: ['vol'],
    description: 'Set the volume (1-100)',
    options: [{ name: 'percent', type: 'integer', description: '1 to 100', required: true, min: 1, max: 100 }],
    async execute(ctx) { const q = needQueue(ctx); q.setVolume(ctx.args.percent); return ctx.reply(`🔊 Volume set to **${ctx.args.percent}%**.`); },
  },
  {
    name: 'loop',
    aliases: ['repeat'],
    description: 'Loop the song, the queue, or turn looping off',
    options: [{ name: 'mode', type: 'string', description: 'off / song / queue', required: true, choices: ['off', 'song', 'queue'] }],
    async execute(ctx) {
      const q = needQueue(ctx);
      q.setRepeatMode({ off: 0, song: 1, queue: 2 }[ctx.args.mode]);
      return ctx.reply(`🔁 Loop: **${ctx.args.mode}**.`);
    },
  },
  {
    name: 'shuffle',
    description: 'Shuffle the queue',
    async execute(ctx) { const q = needQueue(ctx); await q.shuffle(); return ctx.reply('🔀 Queue shuffled.'); },
  },
  {
    name: 'seek',
    description: 'Jump to a position in the song (seconds)',
    options: [{ name: 'seconds', type: 'integer', description: 'Position in seconds', required: true, min: 0 }],
    async execute(ctx) { const q = needQueue(ctx); q.seek(ctx.args.seconds); return ctx.reply(`⏩ Jumped to ${ctx.args.seconds}s.`); },
  },
];
