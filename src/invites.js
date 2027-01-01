const fs = require('node:fs');
const path = require('node:path');

// Délai pendant lequel une invitation supprimée peut encore expliquer une arrivée.
const DELETED_GRACE_MS = 10_000;

/**
 * Garde en mémoire (et sur le disque) les utilisations de chaque invitation,
 * car Discord oublie tout dès qu'une invitation expire ou est supprimée.
 */
class InviteTracker {
  constructor(file) {
    this.file = file;
    this.guilds = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
    this.queues = new Map();
  }

  /** Relève les invitations du serveur. `joined` : un membre vient d'arriver. */
  sync(guild, { joined = false } = {}) {
    // Un relevé à la fois par serveur, pour ne pas compter une arrivée en double.
    const previous = this.queues.get(guild.id) ?? Promise.resolve();
    const run = previous.catch(() => {}).then(async () => {
      const invites = await guild.invites.fetch({ cache: false });
      this.apply(guild.id, [...invites.values()], joined);
    });
    this.queues.set(guild.id, run);
    return run;
  }

  apply(guildId, invites, joined) {
    const known = (this.guilds[guildId] ??= {});
    const active = new Set();
    let explained = false;

    for (const invite of invites) {
      active.add(invite.code);
      const uses = invite.uses ?? 0;
      if (uses > (known[invite.code]?.uses ?? 0)) explained = true;
      known[invite.code] = { inviterId: invite.inviterId, uses, maxUses: invite.maxUses ?? 0 };
    }

    // Une invitation à usage limité disparaît à sa dernière utilisation :
    // son compteur final n'est jamais visible, il faut donc le déduire.
    const now = Date.now();
    const candidates = [];
    for (const [code, record] of Object.entries(known)) {
      if (active.has(code)) continue;
      const recent = !record.deletedAt || now - record.deletedAt < DELETED_GRACE_MS;
      if (recent && record.maxUses > 0 && record.uses === record.maxUses - 1) candidates.push(record);
      record.deletedAt ??= now;
    }
    if (joined && !explained && candidates.length === 1) candidates[0].uses += 1;

    this.save();
  }

  created(invite) {
    if (!invite.guild) return;
    const known = (this.guilds[invite.guild.id] ??= {});
    known[invite.code] ??= { inviterId: invite.inviterId, uses: 0, maxUses: invite.maxUses ?? 0 };
    this.save();
  }

  deleted(invite) {
    const record = this.guilds[invite.guild?.id]?.[invite.code];
    if (!record) return;
    record.deletedAt ??= Date.now();
    this.save();
  }

  count(guildId, userId) {
    return Object.values(this.guilds[guildId] ?? {})
      .filter((record) => record.inviterId === userId)
      .reduce((total, record) => total + record.uses, 0);
  }

  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    // Écriture puis renommage : un arrêt brutal ne corrompt pas le fichier.
    fs.writeFileSync(`${this.file}.tmp`, JSON.stringify(this.guilds));
    fs.renameSync(`${this.file}.tmp`, this.file);
  }
}

module.exports = { InviteTracker };
