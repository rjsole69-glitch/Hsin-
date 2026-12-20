// Loads commands, builds slash JSON, parses prefix args, runs commands.
const fs = require('fs');
const path = require('path');
const { PermissionsBitField } = require('discord.js');
const Context = require('./context');
const db = require('./db');
const { owners } = require('./utils');

const TYPES = { string: 3, integer: 4, boolean: 5, user: 6, channel: 7, role: 8, number: 10, attachment: 11 };

function loadCommands(client) {
  client.commands = new Map(); // name/alias -> command
  client.commandList = [];
  const dir = path.join(__dirname, '..', 'commands');
  for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.js'))) {
    const mod = require(path.join(dir, file));
    for (const cmd of Array.isArray(mod) ? mod : [mod]) {
      cmd.category ??= path.basename(file, '.js');
      cmd.options ??= [];
      client.commandList.push(cmd);
      client.commands.set(cmd.name, cmd);
      for (const a of cmd.aliases || []) client.commands.set(a, cmd);
    }
  }
  return client.commandList;
}

const normChoices = ch => ch?.map(c => (typeof c === 'string' ? { name: c, value: c } : c));

function toSlashJSON(cmd) {
  const json = {
    name: cmd.name,
    description: cmd.description.slice(0, 100),
    options: cmd.options.map(o => ({
      type: TYPES[o.type],
      name: o.name,
      description: (o.description || o.name).slice(0, 100),
      required: !!o.required,
      ...(o.choices ? { choices: normChoices(o.choices) } : {}),
      ...(o.min !== undefined ? { min_value: o.min } : {}),
      ...(o.max !== undefined ? { max_value: o.max } : {}),
    })),
    dm_permission: false,
  };
  if (cmd.permissions) json.default_member_permissions = new PermissionsBitField(cmd.permissions).bitfield.toString();
  return json;
}

// ---------- prefix parsing ----------
function tokenize(str) {
  const re = /"([^"]*)"|(\S+)/g;
  const out = [];
  let m;
  while ((m = re.exec(str))) out.push({ text: m[1] ?? m[2], start: m.index });
  return out;
}

const idOf = s => (s.match(/\d{15,21}/) || [])[0];

async function parsePrefixArgs(ctx, cmd, raw) {
  const tokens = tokenize(raw);
  let t = 0;
  const usage = () =>
    `Usage: \`${ctx.prefix}${cmd.name} ${cmd.options.map(o => (o.required ? `<${o.name}>` : `[${o.name}]`)).join(' ')}\``;

  for (let i = 0; i < cmd.options.length; i++) {
    const o = cmd.options[i];
    if (o.type === 'attachment') {
      const a = ctx.source.attachments.first();
      if (a) ctx.args[o.name] = a;
      else if (o.required) throw new Error('Please attach a file.');
      continue;
    }
    const tok = tokens[t];
    if (!tok) {
      if (o.required) throw new Error(usage());
      continue;
    }
    const isLast = i === cmd.options.length - 1;
    let value;

    if (o.type === 'string') {
      if (isLast) {
        value = raw.slice(tok.start).trim();
        if (/^".*"$/s.test(value)) value = value.slice(1, -1);
        t = tokens.length;
      } else {
        value = tok.text;
        t++;
      }
      if (o.choices) {
        const hit = normChoices(o.choices).find(c => c.value.toLowerCase() === value.toLowerCase() || c.name.toLowerCase() === value.toLowerCase());
        if (!hit) throw new Error(`\`${o.name}\` must be one of: ${normChoices(o.choices).map(c => c.value).join(', ')}`);
        value = hit.value;
      }
    } else {
      t++;
      const text = tok.text;
      switch (o.type) {
        case 'integer':
        case 'number': {
          value = o.type === 'integer' ? parseInt(text, 10) : parseFloat(text);
          if (Number.isNaN(value)) throw new Error(`\`${o.name}\` must be a number.`);
          if (o.min !== undefined && value < o.min) throw new Error(`\`${o.name}\` must be at least ${o.min}.`);
          if (o.max !== undefined && value > o.max) throw new Error(`\`${o.name}\` must be at most ${o.max}.`);
          break;
        }
        case 'boolean':
          value = ['true', 'yes', 'on', 'y', '1'].includes(text.toLowerCase());
          break;
        case 'user': {
          const id = idOf(text);
          value = id ? await ctx.client.users.fetch(id).catch(() => null) : null;
          if (!value) throw new Error(`I couldn't find that user (\`${o.name}\`). Mention them or use their ID.`);
          break;
        }
        case 'channel': {
          const id = idOf(text);
          value = (id && ctx.guild.channels.cache.get(id)) ||
            ctx.guild.channels.cache.find(c => c.name === text.replace(/^#/, '').toLowerCase());
          if (!value) throw new Error(`I couldn't find that channel (\`${o.name}\`).`);
          break;
        }
        case 'role': {
          const id = idOf(text);
          value = (id && ctx.guild.roles.cache.get(id)) ||
            ctx.guild.roles.cache.find(r => r.name.toLowerCase() === text.replace(/^@/, '').toLowerCase());
          if (!value) throw new Error(`I couldn't find that role (\`${o.name}\`).`);
          break;
        }
      }
    }
    ctx.args[o.name] = value;
  }
}

function parseSlashArgs(ctx, cmd) {
  const opts = ctx.source.options;
  for (const o of cmd.options) {
    const got = opts.get(o.name);
    if (!got) continue;
    ctx.args[o.name] =
      o.type === 'user' ? got.user :
      o.type === 'channel' ? got.channel :
      o.type === 'role' ? got.role :
      o.type === 'attachment' ? got.attachment : got.value;
  }
}

// ---------- running ----------
async function run(ctx, cmd) {
  try {
    if (cmd.ownerOnly && !owners().includes(ctx.user.id)) return ctx.error('Only the bot owner can use this command.');
    if (!ctx.guild) return ctx.error('This command only works in a server.');
    if (cmd.permissions && !ctx.member.permissions.has(cmd.permissions)) {
      return ctx.error('You do not have permission to use this command.');
    }
    await cmd.execute(ctx);
  } catch (err) {
    console.error(`Command ${cmd.name} failed:`, err);
    const text = `❌ ${err.userMessage || err.message || 'Something went wrong.'}`;
    try {
      if (ctx.isSlash && (ctx.source.deferred || ctx.source.replied)) await ctx.source.followUp({ content: text, flags: 64 });
      else await ctx.reply({ content: text, ephemeral: true });
    } catch {}
  }
}

async function handleSlash(client, interaction) {
  const cmd = client.commands.get(interaction.commandName);
  if (!cmd) return;
  const ctx = new Context(client, interaction, true);
  ctx.prefix = '/';
  parseSlashArgs(ctx, cmd);
  await run(ctx, cmd);
}

async function handlePrefix(client, message, prefix) {
  const body = message.content.slice(prefix.length).trim();
  const name = body.split(/\s+/)[0]?.toLowerCase();
  const cmd = client.commands.get(name);
  if (!cmd) return false;
  const ctx = new Context(client, message, false);
  ctx.prefix = prefix;
  try {
    await parsePrefixArgs(ctx, cmd, body.slice(name.length).trim());
  } catch (e) {
    await message.reply({ content: `❌ ${e.message}`, allowedMentions: { repliedUser: false } }).catch(() => {});
    return true;
  }
  await run(ctx, cmd);
  return true;
}

const getPrefix = guildId => db.guild(guildId).prefix || process.env.PREFIX || '!';

module.exports = { loadCommands, toSlashJSON, handleSlash, handlePrefix, getPrefix };
