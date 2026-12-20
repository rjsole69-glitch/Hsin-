// One Context class that works for BOTH slash commands and prefix commands,
// so every command is written only once.
const { MessageFlags } = require('discord.js');

class Context {
  constructor(client, source, isSlash) {
    this.client = client;
    this.source = source; // Interaction or Message
    this.isSlash = isSlash;
    this.args = {};
    this.replied = false;
    this.prefix = null;
  }

  get guild() { return this.source.guild; }
  get channel() { return this.source.channel; }
  get member() { return this.source.member; }
  get user() { return this.isSlash ? this.source.user : this.source.author; }

  /** Fetch a GuildMember for a "user" option (null if they are not in the server). */
  async getMember(name) {
    const u = this.args[name];
    if (!u || !this.guild) return null;
    return this.guild.members.fetch(u.id).catch(() => null);
  }

  async defer(ephemeral = false) {
    if (this.isSlash) {
      if (!this.source.deferred && !this.source.replied) {
        await this.source.deferReply(ephemeral ? { flags: MessageFlags.Ephemeral } : {});
      }
    } else {
      await this.channel.sendTyping().catch(() => {});
    }
  }

  /** Reply to the command. Pass a string or a message payload. `ephemeral` only affects slash commands. */
  async reply(payload) {
    if (typeof payload === 'string') payload = { content: payload };
    payload = { ...payload };
    const ephemeral = payload.ephemeral;
    delete payload.ephemeral;

    if (this.isSlash) {
      const i = this.source;
      if (ephemeral) payload.flags = MessageFlags.Ephemeral;
      if (i.deferred && !this.replied) {
        this.replied = true;
        return i.editReply(payload);
      }
      if (this.replied) return i.followUp(payload);
      this.replied = true;
      await i.reply(payload);
      return i.fetchReply().catch(() => null);
    }
    this.replied = true;
    return this.source.reply({ ...payload, allowedMentions: { repliedUser: false, ...(payload.allowedMentions || {}) } });
  }

  /** Send a normal message in the channel (not a reply). */
  send(payload) {
    return this.channel.send(payload);
  }

  /** Convenience: ephemeral-style error. */
  error(text) {
    return this.reply({ content: `❌ ${text}`, ephemeral: true });
  }
}

module.exports = Context;
