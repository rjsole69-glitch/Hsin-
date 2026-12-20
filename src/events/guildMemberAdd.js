const { Events } = require('discord.js');
const db = require('../core/db');
const { embed } = require('../core/utils');

const fill = (tpl, member) =>
  tpl
    .replaceAll('{user}', `${member}`)
    .replaceAll('{username}', member.user.username)
    .replaceAll('{server}', member.guild.name)
    .replaceAll('{count}', String(member.guild.memberCount));

module.exports = {
  name: Events.GuildMemberAdd,
  fill,
  async execute(client, member) {
    const g = db.guild(member.guild.id);
    if (g.autorole) {
      const role = member.guild.roles.cache.get(g.autorole);
      if (role) member.roles.add(role).catch(() => {});
    }
    if (g.channels.welcome) {
      const ch = await member.guild.channels.fetch(g.channels.welcome).catch(() => null);
      if (ch) {
        ch.send({
          content: `${member}`,
          embeds: [embed(fill(g.welcome.message, member), '👋 Welcome!').setThumbnail(member.user.displayAvatarURL())],
        }).catch(() => {});
      }
    }
  },
};
