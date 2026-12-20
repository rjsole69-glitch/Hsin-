const { embed } = require('./utils');

module.exports = client => {
  const d = client.distube;
  d.on('playSong', (queue, song) => {
    queue.textChannel?.send({
      embeds: [embed(`[${song.name}](${song.url})\nDuration: \`${song.formattedDuration}\` • Requested by ${song.user}`, '🎶 Now playing')],
    }).catch(() => {});
  });
  d.on('addSong', (queue, song) => {
    queue.textChannel?.send({ embeds: [embed(`Added [${song.name}](${song.url}) \`${song.formattedDuration}\` to the queue.`)] }).catch(() => {});
  });
  d.on('addList', (queue, playlist) => {
    queue.textChannel?.send({ embeds: [embed(`Added playlist **${playlist.name}** (${playlist.songs.length} songs).`)] }).catch(() => {});
  });
  d.on('finish', queue => queue.textChannel?.send('✅ Queue finished.').catch(() => {}));
  d.on('error', (error, queue) => {
    console.error('DisTube error:', error);
    queue?.textChannel?.send(`❌ Music error: ${String(error.message || error).slice(0, 300)}`).catch(() => {});
  });
};
