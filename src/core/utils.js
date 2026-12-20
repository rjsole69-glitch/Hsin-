const { EmbedBuilder } = require('discord.js');

const COLOR = 0x5865f2;

function embed(description, title) {
  const e = new EmbedBuilder().setColor(COLOR);
  if (description) e.setDescription(description);
  if (title) e.setTitle(title);
  return e;
}

// "1h30m", "10m", "2d", "45s", "1w" -> milliseconds (null if invalid)
function parseDuration(input) {
  if (!input) return null;
  const re = /(\d+)\s*(w|d|h|m|s)/gi;
  const mult = { s: 1e3, m: 6e4, h: 36e5, d: 864e5, w: 6048e5 };
  let total = 0, m, matched = '';
  while ((m = re.exec(input))) {
    total += parseInt(m[1], 10) * mult[m[2].toLowerCase()];
    matched += m[0];
  }
  return matched.replace(/\s/g, '').length === input.replace(/\s/g, '').length && total > 0 ? total : null;
}

function formatDuration(ms) {
  const s = Math.floor(ms / 1000);
  const parts = [];
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  if (d) parts.push(`${d}d`);
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  if (sec || !parts.length) parts.push(`${sec}s`);
  return parts.join(' ');
}

const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const shuffle = arr => arr.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
const truncate = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const ts = (ms, style = 'R') => `<t:${Math.floor(ms / 1000)}:${style}>`;
const sleep = ms => new Promise(r => setTimeout(r, ms));

function owners() {
  return (process.env.OWNER_IDS || '').split(',').map(s => s.trim()).filter(Boolean);
}

module.exports = { COLOR, embed, parseDuration, formatDuration, pick, shuffle, truncate, ts, sleep, owners };
