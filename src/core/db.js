// Tiny JSON database. No native modules needed.
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', '..', 'data');
const FILE = path.join(DIR, 'db.json');

let data = { guilds: {}, giveaways: {}, reminders: [] };
try {
  fs.mkdirSync(DIR, { recursive: true });
  if (fs.existsSync(FILE)) data = { ...data, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) };
} catch (e) {
  console.error('Could not read db.json, starting fresh:', e.message);
}

let timer = null;
function save() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    fs.writeFile(FILE, JSON.stringify(data, null, 2), err => err && console.error('DB save failed:', err));
  }, 500);
}

function guild(id) {
  if (!data.guilds[id]) data.guilds[id] = {};
  const g = data.guilds[id];
  g.prefix ??= null;
  g.channels ??= {}; // welcome, leave, suggestions, modlog, ticketlog
  g.welcome ??= { message: 'Welcome {user} to **{server}**! You are member #{count}.' };
  g.autorole ??= null;
  g.autoresponders ??= [];
  g.warnings ??= {};
  g.xp ??= {};
  g.ticket ??= { categoryId: null, supportRoleId: null, counter: 0 };
  return g;
}

process.on('exit', () => {
  try { fs.writeFileSync(FILE, JSON.stringify(data, null, 2)); } catch {}
});
process.on('SIGINT', () => process.exit(0));

module.exports = { data, guild, save };
