const { EmbedBuilder, RESTJSONErrorCodes } = require('discord.js');

const COLOR = 0x2b2d31;
const MAX_DESCRIPTION = 4096;
const format = (number) => number.toLocaleString('fr-FR');

/** Regroupe les lignes en blocs qui tiennent chacun dans un embed. */
function chunkLines(lines, max = MAX_DESCRIPTION) {
  const chunks = [];
  let current = '';
  for (const line of lines) {
    if (current && current.length + 1 + line.length > max) {
      chunks.push(current);
      current = '';
    }
    current += (current ? '\n' : '') + line;
  }
  if (current) chunks.push(current);
  return chunks;
}

async function vc(message) {
  const { guild, client } = message;
  // Les compteurs de Discord évitent de charger tous les membres du serveur.
  const fresh = await client.guilds.fetch({ guild: guild.id, withCounts: true, force: true });
  const inVoice = guild.voiceStates.cache.filter((state) => state.channelId);

  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(`Statistiques de ${guild.name}`)
    .setThumbnail(guild.iconURL({ size: 256 }))
    .setDescription(
      [
        `> Membres : **${format(guild.memberCount)}**`,
        `> En Ligne : **${format(fresh.approximatePresenceCount ?? 0)}**`,
        `> En Vocal : **${format(inVoice.size)}**`,
        `> En Stream : **${format(inVoice.filter((state) => state.streaming).size)}**`,
      ].join('\n'),
    );
  await message.channel.send({ embeds: [embed] });
}

async function perms(message) {
  const { guild } = message;
  const roles = [...guild.roles.cache.values()]
    .filter((role) => role.id !== guild.id) // @everyone
    .sort((a, b) => a.comparePositionTo(b));

  if (!roles.length) return message.channel.send("Ce serveur n'a aucun rôle.");

  const pages = chunkLines(roles.map((role, index) => `**${index + 1}.** ${role}`));
  for (const [index, page] of pages.entries()) {
    const embed = new EmbedBuilder().setColor(COLOR).setDescription(page);
    if (index === 0) embed.setTitle(`Rôles de ${guild.name} (${roles.length})`);
    await message.channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
  }
}

async function invite(message, args, { tracker, prefix }) {
  const { guild, client } = message;
  const userId = args[0]?.match(/^(?:<@!?)?(\d{17,20})>?$/)?.[1];
  if (!userId) return message.channel.send(`Utilisation : \`${prefix}invite <id de la personne>\``);

  const user = await client.users.fetch(userId).catch((error) => {
    if (error.code === RESTJSONErrorCodes.UnknownUser) return null;
    throw error;
  });
  if (!user) return message.channel.send('Aucun utilisateur trouvé avec cet ID.');

  try {
    await tracker.sync(guild);
  } catch (error) {
    if (error.code !== RESTJSONErrorCodes.MissingPermissions) throw error;
    return message.channel.send(
      "J'ai besoin de la permission **Gérer le serveur** pour voir les invitations.",
    );
  }

  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(`Invitations de ${user.displayName}`)
    .setThumbnail(user.displayAvatarURL({ size: 256 }))
    .setDescription(`> Invitations : **${format(tracker.count(guild.id, userId))}**`);
  await message.channel.send({ embeds: [embed] });
}

module.exports = { commands: { vc, perms, invite }, chunkLines };
