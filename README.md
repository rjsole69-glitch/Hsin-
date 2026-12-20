# All-in-one Discord Bot (discord.js v14)

74 commands. Every command works as a **slash command** (`/hug @user`) and as a **prefix command** (`!hug @user`).

## Setup

1. Install Node.js 18.17 or newer.
2. In the [Discord Developer Portal](https://discord.com/developers/applications): create an application, add a Bot, copy the **token**, and turn ON these Privileged Gateway Intents: **Server Members Intent** and **Message Content Intent**.
3. Invite the bot with the scopes `bot` and `applications.commands` and Administrator permission (or at least: Manage Channels/Roles/Messages/Emojis & Stickers, Kick/Ban/Moderate Members, Connect, Speak).
4. Copy `.env.example` to `.env` and fill in `TOKEN`, `CLIENT_ID`, `OWNER_IDS` (your own user ID) and optionally `GUILD_ID`.
5. Run:
   ```
   npm install
   npm run deploy     # registers slash commands (once, and again when you add/change commands)
   npm start
   ```

## Commands

| Category | Commands |
|---|---|
| TTS | `tts <text>`, `ttslang <code>`, `ttsleave` |
| Auto responder | `autoresponder add/addexact/remove/list` (alias `ar`) |
| Music | `play`, `pause`, `resume`, `skip`, `previous`, `stop`, `queue`, `nowplaying`, `volume`, `loop`, `shuffle`, `seek` |
| Utility | `ping`, `help`, `avatar`, `userinfo`, `serverinfo`, `botinfo`, `remind` |
| Admin | `setprefix`, `setchannel`, `say`, `announce`, `embed`, `role`, `nick` |
| Giveaway | `gstart <duration> <winners> <prize>`, `gend`, `greroll`, `glist` |
| Community | `suggest`, `poll`, `rank`, `leaderboard` (XP/levels earned by chatting) |
| Welcome | `setwelcome`, `welcometest`, `welcomeoff`, `autorole` |
| Moderation | `kick`, `ban`, `unban`, `timeout`, `untimeout`, `warn`, `warnings`, `clearwarns`, `purge`, `slowmode`, `lock`, `unlock` |
| Fun | `hug`, `kiss`, `holdhands`, `slap`, `kickfun`, `punch`, `pat`, `cuddle`, `poke`, `bite`, `8ball`, `coinflip`, `dice` |
| Direct message | `dm <user> <message>` (owner only) |
| Tickets | `ticketsetup`, `ticketclose`, `ticketadd`, `ticketremove` |
| Emoji & sticker | `stealemoji`, `stealsticker` |

## Prefix tips

- Put multi-word values in quotes when more text follows: `!ar add "good morning" Good morning to you!`
- The last text value never needs quotes: `!gstart 1h 2 Discord Nitro`
- Durations: `30s`, `10m`, `2h`, `1d`, `1h30m`

## Direct message relay

1. Owner runs `/dm @user Hello!` and the user gets the message from the bot.
2. When the user replies to the bot in DM, the bot forwards it to every ID in `OWNER_IDS`.
3. You answer by using Discord's **Reply** on the forwarded message in your DM with the bot. The bot sends your answer to that user.

Any user who DMs the bot is forwarded to the owner, not only people you messaged first.

## Setup helpers

- `/setchannel welcome #welcome` then `/setwelcome #welcome Welcome {user} to {server}! You are member #{count}`
- `/setchannel suggestions #suggestions`, `/setchannel modlog #mod-log`, `/setchannel ticketlog #ticket-logs`
- `/ticketsetup support_role:@Staff category:Tickets` posts the "Open a ticket" button panel in the current channel.

## Notes

- Music uses DisTube with YouTube and yt-dlp. YouTube changes often, so if playback breaks run `npm update distube @distube/youtube @distube/yt-dlp`. Some YouTube videos may need cookies (see the `@distube/youtube` docs).
- TTS and music cannot share one voice channel at the same time. TTS refuses while music is playing.
- Data (settings, warnings, giveaways, XP) is stored in `data/db.json`. Back it up.
- Run it 24/7 on a VPS or host with `pm2 start index.js --name bot`.
- Respect Discord's rules: do not use `dm` to mass-message members.
