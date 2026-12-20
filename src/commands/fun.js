// Fun / roleplay commands. GIFs come from the free nekos.best API (no key needed).
const { EmbedBuilder } = require('discord.js');
const { COLOR, pick } = require('../core/utils');

async function gif(endpoint) {
  try {
    const res = await fetch(`https://nekos.best/api/v2/${endpoint}`, { signal: AbortSignal.timeout(5000) });
    const json = await res.json();
    return json.results?.[0]?.url || null;
  } catch {
    return null;
  }
}

// name, nekos.best endpoint, sentence templates ({a} = you, {b} = target)
const ACTIONS = [
  ['hug', 'hug', ['{a} gives {b} a warm hug 🤗', '{a} hugs {b} tightly 🫂']],
  ['kiss', 'kiss', ['{a} kisses {b} 😘', '{a} gives {b} a sweet kiss 💋']],
  ['holdhands', 'handhold', ['{a} holds hands with {b} 🥰', '{a} gently takes {b}\'s hand 💞']],
  ['slap', 'slap', ['{a} slaps {b} 👋', '{a} slaps {b} right in the face 😤']],
  ['kickfun', 'kick', ['{a} kicks {b} 🦶', '{a} sends {b} flying with a kick 💥']],
  ['punch', 'punch', ['{a} punches {b} 👊', '{a} lands a punch on {b} 💢']],
  ['pat', 'pat', ['{a} pats {b} 🥺', '{a} gives {b} gentle head pats ✨']],
  ['cuddle', 'cuddle', ['{a} cuddles {b} 🥰', '{a} snuggles up to {b} 🧸']],
  ['poke', 'poke', ['{a} pokes {b} 👉', '{a} keeps poking {b} 👀']],
  ['bite', 'bite', ['{a} bites {b} 😬', '{a} nibbles on {b} 🦷']],
];

const actionCommands = ACTIONS.map(([name, endpoint, lines]) => ({
  name,
  aliases: name === 'kickfun' ? ['fkick'] : [],
  description: `Fun: ${name === 'kickfun' ? 'kick' : name === 'holdhands' ? 'hold hands with' : name} someone (just a GIF, nothing real)`,
  options: [{ name: 'user', type: 'user', description: 'Who?', required: true }],
  async execute(ctx) {
    const target = ctx.args.user;
    await ctx.defer();
    const url = await gif(endpoint);
    const self = target.id === ctx.user.id;
    const text = pick(lines).replace('{a}', `**${ctx.member.displayName}**`).replace('{b}', self ? '**themselves**' : `**${target.username}**`);
    const e = new EmbedBuilder().setColor(COLOR).setDescription(text);
    if (url) e.setImage(url);
    return ctx.reply({ content: self ? undefined : `${target}`, embeds: [e] });
  },
}));

const BALL = [
  'It is certain.', 'Without a doubt.', 'Yes, definitely.', 'Most likely.', 'Signs point to yes.',
  'Reply hazy, try again.', 'Ask again later.', 'Better not tell you now.',
  "Don't count on it.", 'My reply is no.', 'Very doubtful.', 'Outlook not so good.',
];

module.exports = [
  ...actionCommands,
  {
    name: '8ball',
    description: 'Ask the magic 8-ball',
    options: [{ name: 'question', type: 'string', description: 'Your question', required: true }],
    async execute(ctx) { return ctx.reply(`🎱 **${ctx.args.question}**\n${pick(BALL)}`); },
  },
  {
    name: 'coinflip',
    aliases: ['flip'],
    description: 'Flip a coin',
    async execute(ctx) { return ctx.reply(`🪙 It's **${Math.random() < 0.5 ? 'Heads' : 'Tails'}**!`); },
  },
  {
    name: 'dice',
    aliases: ['roll'],
    description: 'Roll a dice',
    options: [{ name: 'sides', type: 'integer', description: 'Number of sides (default 6)', min: 2, max: 1000 }],
    async execute(ctx) {
      const n = ctx.args.sides || 6;
      return ctx.reply(`🎲 You rolled a **${1 + Math.floor(Math.random() * n)}** (d${n}).`);
    },
  },
];
