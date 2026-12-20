
const db = require('../core/db');
const { embed, truncate } = require('../core/utils');

module.exports = [
  {
    name: 'autoresponder',
    aliases: ['ar'],
    description: 'Manage automatic replies',
    permissions: 'ManageGuild',
    options: [
      {
        name: 'action',
        type: 'string',
        description: 'Choose an action',
        required: true,
        choices: ['add', 'addexact', 'edit', 'remove', 'list']
      },
      {
        name: 'trigger',
        type: 'string',
        description: 'Trigger word or phrase'
      },
      {
        name: 'response',
        type: 'string',
        description: 'Bot response'
      }
    ],

    async execute(ctx) {
      const g = db.guild(ctx.guild.id);
      if (!Array.isArray(g.autoresponders)) {
        g.autoresponders = [];
      }

      const action = ctx.args.action;
      const trigger = ctx.args.trigger?.toLowerCase().trim();
      const response = ctx.args.response;

      if (action === 'list') {
        if (!g.autoresponders.length) {
          return ctx.reply('No auto responders found.');
        }

        const lines = g.autoresponders.map((a, i) =>
          `**${i + 1}.** \`${truncate(a.trigger, 40)}\` (${a.mode}) → ${truncate(a.response, 60)}`
        );

        return ctx.reply({
          embeds: [embed(lines.join('\n').slice(0, 4000), 'Auto Responders')]
        });
      }

      if (!trigger) return ctx.error('Please provide a trigger.');

      const existing = g.autoresponders.find(
        a => a.trigger === trigger
      );

      if (action === 'remove') {
        if (!existing) return ctx.error('Trigger not found.');

        g.autoresponders = g.autoresponders.filter(
          a => a.trigger !== trigger
        );

        db.save();
        return ctx.reply(`Removed responder: ${trigger}`);
      }

      if (action === 'edit') {
        if (!existing) return ctx.error('Trigger not found.');
        if (!response) return ctx.error('Provide a new response.');

        existing.response = response;
        db.save();

        return ctx.reply(`Updated responder: ${trigger}`);
      }

      if (!response) return ctx.error('Please provide a response.');

      if (existing) {
        return ctx.error('Trigger already exists. Use edit to update it.');
      }

      if (g.autoresponders.length >= 100) {
        return ctx.error('Maximum 100 responders reached.');
      }

      g.autoresponders.push({
        trigger,
        response,
        mode: action === 'addexact' ? 'exact' : 'contains'
      });

      db.save();

      return ctx.reply(`Added auto responder: ${trigger}`);
    }
  }
];
