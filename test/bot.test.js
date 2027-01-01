const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Collection } = require('discord.js');
const { commands, chunkLines } = require('../src/commands');
const { InviteTracker } = require('../src/invites');

const USER = '123456789012345678';
const tmpFile = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bot-')), 'data', 'invites.json');
const inv = (code, uses, maxUses = 0, inviterId = USER) => ({ code, uses, maxUses, inviterId });

function fakeMessage(guild, client = {}) {
  const sent = [];
  return { guild, client, sent, channel: { send: async (payload) => sent.push(payload) } };
}

test('-vc affiche les statistiques du serveur', async () => {
  const guild = {
    id: '1',
    name: 'Yurei',
    memberCount: 18835,
    iconURL: () => 'https://cdn.discordapp.com/icon.png',
    voiceStates: {
      cache: new Collection([
        ['a', { channelId: '9', streaming: true }],
        ['b', { channelId: '9', streaming: false }],
        ['c', { channelId: null, streaming: false }],
      ]),
    },
  };
  const message = fakeMessage(guild, { guilds: { fetch: async () => ({ approximatePresenceCount: 1541 }) } });
  await commands.vc(message);
  const embed = message.sent[0].embeds[0].data;
  assert.equal(embed.title, 'Statistiques de Yurei');
  assert.equal(
    embed.description.replace(/[\u202f\u00a0]/g, ' '),
    '> Membres : **18 835**\n> En Ligne : **1 541**\n> En Vocal : **2**\n> En Stream : **1**',
  );
});

test('-perms liste les rôles du plus bas au plus haut, sans @everyone', async () => {
  const role = (id, position) => ({
    id,
    position,
    comparePositionTo: (other) => position - other.position,
    toString: () => `<@&${id}>`,
  });
  const cache = new Collection([role('30', 3), role('1', 0), role('10', 1), role('20', 2)].map((r) => [r.id, r]));
  const message = fakeMessage({ id: '1', name: 'Yurei', roles: { cache } });
  await commands.perms(message);
  assert.equal(message.sent[0].embeds[0].data.description, '**1.** <@&10>\n**2.** <@&20>\n**3.** <@&30>');
});

test('250 rôles tiennent dans les limites de Discord', () => {
  const lines = Array.from({ length: 250 }, (_, i) => `**${i + 1}.** <@&${USER}>`);
  const pages = chunkLines(lines);
  assert.ok(pages.every((page) => page.length <= 4096));
  assert.equal(pages.join('\n'), lines.join('\n'));
});

test("-invite additionne les invitations de la personne", async () => {
  const tracker = new InviteTracker(tmpFile());
  const invites = [inv('a', 3), inv('b', 2), inv('c', 7, 0, '999')];
  const guild = { id: '1', invites: { fetch: async () => new Collection(invites.map((i) => [i.code, i])) } };
  const user = { displayName: 'Nat', displayAvatarURL: () => 'https://cdn.discordapp.com/a.png' };
  const message = fakeMessage(guild, { users: { fetch: async () => user } });
  await commands.invite(message, [USER], { tracker, prefix: '-' });
  assert.equal(message.sent[0].embeds[0].data.description, '> Invitations : **5**');

  await commands.invite(message, ['abc'], { tracker, prefix: '-' });
  assert.match(message.sent[1], /Utilisation/);
});

test('-invite signale la permission manquante', async () => {
  const fetch = async () => { throw Object.assign(new Error('Missing Permissions'), { code: 50013 }); };
  const message = fakeMessage({ id: '1', invites: { fetch } }, { users: { fetch: async () => ({}) } });
  await commands.invite(message, [USER], { tracker: new InviteTracker(tmpFile()), prefix: '-' });
  assert.match(message.sent[0], /Gérer le serveur/);
});

test('les invitations expirées restent comptées après un redémarrage', () => {
  const file = tmpFile();
  const tracker = new InviteTracker(file);
  tracker.apply('1', [inv('a', 4)], false);
  tracker.apply('1', [], false);
  assert.equal(new InviteTracker(file).count('1', USER), 4);
});

test('la dernière utilisation d’une invitation limitée est comptée une seule fois', () => {
  const tracker = new InviteTracker(tmpFile());
  const guild = { id: '1' };
  tracker.created({ ...inv('once', 0, 1), guild });
  tracker.deleted({ code: 'once', guild });
  tracker.apply('1', [], true);
  tracker.apply('1', [], true);
  assert.equal(tracker.count('1', USER), 1);
});

test('une arrivée expliquée par une autre invitation ne compte pas pour la limitée', () => {
  const tracker = new InviteTracker(tmpFile());
  tracker.apply('1', [inv('once', 0, 1), inv('b', 0, 0, '999')], false);
  tracker.apply('1', [inv('b', 1, 0, '999')], true);
  assert.equal(tracker.count('1', USER), 0);
  assert.equal(tracker.count('1', '999'), 1);
});

test('le serveur web répond quand PORT est défini', async () => {
  const { startWeb } = require('../src/web');
  assert.equal(startWeb({}), null);
  const server = startWeb({ PORT: '38471' });
  try {
    const response = await fetch('http://127.0.0.1:38471');
    assert.equal(await response.text(), 'Bot en ligne');
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
