/**
 * Portable storage layer:
 * - Production (Vercel & Netlify): Upstash Redis REST API (zero extra packages).
 * - Local dev / tests fallback: in-memory store.
 *
 * Letter metadata, encrypted envelopes, and optional reminder emails are stored
 * under separate keys so reminder handling never touches ciphertext.
 */

const PREFIX = 'df:';
const SCHEDULE_KEY = `${PREFIX}schedule`;

function createMemoryStore() {
  const kv = new Map();
  const schedule = new Map(); // id -> unlockMs

  return {
    name: 'memory',
    async saveLetter({ meta, envelope, reminder }) {
      kv.set(`${PREFIX}meta:${meta.id}`, JSON.stringify(meta));
      kv.set(`${PREFIX}env:${meta.id}`, JSON.stringify(envelope));
      if (reminder) {
        kv.set(`${PREFIX}rem:${meta.id}`, JSON.stringify(reminder));
        schedule.set(meta.id, Date.parse(meta.unlockAt));
      }
    },
    async getMeta(id) {
      const raw = kv.get(`${PREFIX}meta:${id}`);
      return raw ? JSON.parse(raw) : null;
    },
    async getEnvelope(id) {
      const raw = kv.get(`${PREFIX}env:${id}`);
      return raw ? JSON.parse(raw) : null;
    },
    async getReminder(id) {
      const raw = kv.get(`${PREFIX}rem:${id}`);
      return raw ? JSON.parse(raw) : null;
    },
    async listDueReminderIds(nowMs) {
      const due = [];
      for (const [id, unlockMs] of schedule.entries()) {
        if (unlockMs <= nowMs) due.push(id);
      }
      return due;
    },
    async markReminderNotified(id, notifiedAtIso) {
      const rem = await this.getReminder(id);
      if (rem) {
        rem.notifiedAt = notifiedAtIso;
        kv.set(`${PREFIX}rem:${id}`, JSON.stringify(rem));
      }
      schedule.delete(id);
    },
  };
}

function createUpstashRestStore({ url, token }) {
  const endpoint = url.replace(/\/+$/, '');

  async function command(args) {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args),
    });
    if (!res.ok) {
      throw new Error(`UPSTASH_ERROR_${res.status}`);
    }
    const data = await res.json();
    if (data.error) {
      throw new Error(`UPSTASH_CMD_ERROR`);
    }
    return data.result;
  }

  async function pipeline(commands) {
    const res = await fetch(`${endpoint}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(commands),
    });
    if (!res.ok) {
      throw new Error(`UPSTASH_PIPELINE_ERROR_${res.status}`);
    }
    const results = await res.json();
    for (const item of results) {
      if (item?.error) throw new Error('UPSTASH_PIPELINE_ITEM_ERROR');
    }
    return results.map((r) => r.result);
  }

  return {
    name: 'upstash-redis-rest',
    async saveLetter({ meta, envelope, reminder }) {
      const cmds = [
        ['SET', `${PREFIX}meta:${meta.id}`, JSON.stringify(meta)],
        ['SET', `${PREFIX}env:${meta.id}`, JSON.stringify(envelope)],
      ];
      if (reminder) {
        cmds.push(['SET', `${PREFIX}rem:${meta.id}`, JSON.stringify(reminder)]);
        cmds.push(['ZADD', SCHEDULE_KEY, String(Date.parse(meta.unlockAt)), meta.id]);
      }
      await pipeline(cmds);
    },
    async getMeta(id) {
      const raw = await command(['GET', `${PREFIX}meta:${id}`]);
      return raw ? JSON.parse(raw) : null;
    },
    async getEnvelope(id) {
      const raw = await command(['GET', `${PREFIX}env:${id}`]);
      return raw ? JSON.parse(raw) : null;
    },
    async getReminder(id) {
      const raw = await command(['GET', `${PREFIX}rem:${id}`]);
      return raw ? JSON.parse(raw) : null;
    },
    async listDueReminderIds(nowMs) {
      const ids = await command(['ZRANGEBYSCORE', SCHEDULE_KEY, '-inf', String(nowMs), 'LIMIT', '0', '100']);
      return Array.isArray(ids) ? ids : [];
    },
    async markReminderNotified(id, notifiedAtIso) {
      const rem = await this.getReminder(id);
      const cmds = [['ZREM', SCHEDULE_KEY, id]];
      if (rem) {
        rem.notifiedAt = notifiedAtIso;
        cmds.push(['SET', `${PREFIX}rem:${id}`, JSON.stringify(rem)]);
      }
      await pipeline(cmds);
    },
  };
}

let cachedMemoryStore = null;

export function getStore(env = process.env) {
  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    return createUpstashRestStore({ url, token });
  }
  if (!cachedMemoryStore) {
    cachedMemoryStore = createMemoryStore();
  }
  return cachedMemoryStore;
}
