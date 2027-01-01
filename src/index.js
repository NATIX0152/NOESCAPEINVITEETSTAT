const fs = require('node:fs');
const path = require('node:path');
const { Client, Events, GatewayIntentBits } = require('discord.js');
const { commands } = require('./commands');
const { InviteTracker } = require('./invites');
const { startWeb } = require('./web');

const root = path.join(__dirname, '..');
const envFile = path.join(root, '.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

const token = process.env.DISCORD_TOKEN;
const prefix = process.env.PREFIX || '-';
if (!token) {
  console.error('DISCORD_TOKEN manquant : copie .env.example en .env et ajoute le token du bot.');
  process.exit(1);
}

const tracker = new InviteTracker(path.join(root, 'data', 'invites.json'));
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildInvites,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

const syncInvites = (guild, options) =>
  tracker.sync(guild, options).catch((error) => {
    console.warn(`Invitations illisibles sur ${guild.name} : ${error.message}`);
  });

client.once(Events.ClientReady, async () => {
  console.log(`Connecté en tant que ${client.user.tag}`);
  for (const guild of client.guilds.cache.values()) await syncInvites(guild);
});
client.on(Events.GuildCreate, (guild) => syncInvites(guild));
client.on(Events.GuildMemberAdd, (member) => {
  // Les bots arrivent par autorisation, pas par une invitation.
  if (!member.user.bot) syncInvites(member.guild, { joined: true });
});
client.on(Events.InviteCreate, (invite) => tracker.created(invite));
client.on(Events.InviteDelete, (invite) => tracker.deleted(invite));

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot || !message.inGuild() || !message.content.startsWith(prefix)) return;
  const [name, ...args] = message.content.slice(prefix.length).trim().split(/\s+/);
  const key = name.toLowerCase();
  if (!Object.hasOwn(commands, key)) return;

  try {
    await commands[key](message, args, { tracker, prefix });
  } catch (error) {
    console.error(`Erreur dans ${prefix}${key} :`, error);
    await message.channel.send('Une erreur est survenue.').catch(() => {});
  }
});

client.on(Events.Error, (error) => console.error('Erreur Discord :', error));
startWeb();
client.login(token).catch((error) => {
  console.error(`Connexion impossible : ${error.message}`);
  process.exit(1);
});
