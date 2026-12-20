// Registers slash commands with Discord. Run:  npm run deploy
// If GUILD_ID is set in .env, commands are registered to that server only (instant). Otherwise globally (up to 1 hour).
require('dotenv').config();
const { REST, Routes } = require('discord.js');
const { loadCommands, toSlashJSON } = require('./src/core/handler');

const { TOKEN, CLIENT_ID, GUILD_ID } = process.env;
if (!TOKEN || !CLIENT_ID) {
  console.error('Set TOKEN and CLIENT_ID in .env first.');
  process.exit(1);
}

const list = loadCommands({});
const body = list.map(toSlashJSON);
if (body.length > 100) console.warn(`Warning: ${body.length} commands, Discord allows 100 global slash commands.`);

const rest = new REST({ version: '10' }).setToken(TOKEN);
(async () => {
  const route = GUILD_ID ? Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID) : Routes.applicationCommands(CLIENT_ID);
  await rest.put(route, { body });
  console.log(`Registered ${body.length} slash commands ${GUILD_ID ? `to guild ${GUILD_ID}` : 'globally'}.`);
})().catch(e => { console.error(e); process.exit(1); });
