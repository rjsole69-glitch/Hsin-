require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Client, GatewayIntentBits, Partials } = require('discord.js');
const { DisTube } = require('distube');
const { YouTubePlugin } = require('@distube/youtube');
const { YtDlpPlugin } = require('@distube/yt-dlp');
const { loadCommands } = require('./src/core/handler');

if (!process.env.TOKEN) {
  console.error('Missing TOKEN in .env');
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,       // privileged: welcome / autorole
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,     // privileged: prefix commands / autoresponder
    GatewayIntentBits.GuildVoiceStates,   // music + TTS
    GatewayIntentBits.DirectMessages,     // DM relay
  ],
  partials: [Partials.Channel, Partials.Message], // needed to receive DMs
});

// Music (DisTube). Needs FFmpeg (ffmpeg-static is bundled).
client.distube = new DisTube(client, {
  emitNewSongOnly: true,
  ffmpeg: { path: require('ffmpeg-static') },
  plugins: [new YouTubePlugin(), new YtDlpPlugin({ update: true })],
});
require('./src/core/music-events')(client);

loadCommands(client);

for (const file of fs.readdirSync(path.join(__dirname, 'src', 'events')).filter(f => f.endsWith('.js'))) {
  const ev = require(path.join(__dirname, 'src', 'events', file));
  client[ev.once ? 'once' : 'on'](ev.name, (...args) => ev.execute(client, ...args));
}

process.on('unhandledRejection', e => console.error('Unhandled rejection:', e));
client.login(process.env.TOKEN);
