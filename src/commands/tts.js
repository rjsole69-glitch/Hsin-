// Text-to-speech in voice channels using Google TTS (no API key needed).
const {
  joinVoiceChannel, createAudioPlayer, createAudioResource, AudioPlayerStatus,
  VoiceConnectionStatus, entersState, NoSubscriberBehavior,
} = require('@discordjs/voice');
const googleTTS = require('google-tts-api');
const db = require('../core/db');

const sessions = new Map(); // guildId -> { connection, player, queue, playing, idle }

function destroy(guildId) {
  const s = sessions.get(guildId);
  if (!s) return false;
  clearTimeout(s.idle);
  try { s.player.stop(); s.connection.destroy(); } catch {}
  sessions.delete(guildId);
  return true;
}

async function playNext(guildId) {
  const s = sessions.get(guildId);
  if (!s || s.playing) return;
  const url = s.queue.shift();
  if (!url) {
    s.idle = setTimeout(() => destroy(guildId), 60_000); // leave after 1 min of silence
    return;
  }
  clearTimeout(s.idle);
  s.playing = true;
  s.player.play(createAudioResource(url));
}

async function ensureSession(ctx, voiceChannel) {
  let s = sessions.get(ctx.guild.id);
  if (s && s.connection.joinConfig.channelId === voiceChannel.id) return s;
  if (s) destroy(ctx.guild.id);

  const connection = joinVoiceChannel({
    channelId: voiceChannel.id,
    guildId: ctx.guild.id,
    adapterCreator: ctx.guild.voiceAdapterCreator,
    selfDeaf: true,
  });
  await entersState(connection, VoiceConnectionStatus.Ready, 15_000).catch(err => {
    connection.destroy();
    throw new Error('Could not join your voice channel (check my Connect/Speak permissions).');
  });
  const player = createAudioPlayer({ behaviors: { noSubscriber: NoSubscriberBehavior.Pause } });
  connection.subscribe(player);
  s = { connection, player, queue: [], playing: false, idle: null };
  player.on(AudioPlayerStatus.Idle, () => { s.playing = false; playNext(ctx.guild.id); });
  player.on('error', err => { console.error('TTS player error:', err.message); s.playing = false; playNext(ctx.guild.id); });
  connection.on(VoiceConnectionStatus.Disconnected, () => destroy(ctx.guild.id));
  sessions.set(ctx.guild.id, s);
  return s;
}

module.exports = [
  {
    name: 'tts',
    aliases: ['say-vc', 'speak'],
    description: 'Speak a message in your voice channel',
    options: [{ name: 'text', type: 'string', description: 'What should I say?', required: true }],
    async execute(ctx) {
      const vc = ctx.member.voice?.channel;
      if (!vc) return ctx.error('Join a voice channel first.');
      if (ctx.client.distube.getQueue(ctx.guild)) return ctx.error('Music is playing right now. Stop it first, then use TTS.');
      const text = ctx.args.text.slice(0, 500);
      const lang = db.guild(ctx.guild.id).ttsLang || 'en';
      await ctx.defer();
      const s = await ensureSession(ctx, vc);
      const parts = googleTTS.getAllAudioUrls(text, { lang, slow: false, host: 'https://translate.google.com' });
      s.queue.push(...parts.map(p => p.url));
      playNext(ctx.guild.id);
      return ctx.reply(`🗣️ Speaking in **${vc.name}** (${lang}).`);
    },
  },
  {
    name: 'ttslang',
    description: 'Set the TTS language for this server (en, hi, es, fr, de, ja, ar, ...)',
    permissions: 'ManageGuild',
    options: [{ name: 'code', type: 'string', description: 'Language code like en, hi, es, fr', required: true }],
    async execute(ctx) {
      const code = ctx.args.code.toLowerCase();
      if (!/^[a-z]{2}(-[a-z]{2,4})?$/i.test(code)) return ctx.error('Use a language code like `en`, `hi`, `es`, `fr`.');
      db.guild(ctx.guild.id).ttsLang = code;
      db.save();
      return ctx.reply(`✅ TTS language set to \`${code}\`.`);
    },
  },
  {
    name: 'ttsleave',
    aliases: ['ttsstop'],
    description: 'Make the TTS bot leave the voice channel',
    async execute(ctx) {
      return ctx.reply(destroy(ctx.guild.id) ? '👋 Left the voice channel.' : 'I am not speaking anywhere right now.');
    },
  },
];
