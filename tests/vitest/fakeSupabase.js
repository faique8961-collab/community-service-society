// Shared in-memory Supabase fake. Tests mutate `db` before rendering.

export const db = { configured: true, tables: {}, errors: {}, calls: [], session: null, profile: null, authListeners: [] };
export function resetDb() {
  db.configured = true;
  db.tables = {};
  db.errors = {};
  db.calls = [];
  db.session = null;
  db.profile = null;
  db.authListeners = [];
}
function builder(table) {
  const q = { table, filters: [] };
  const run = () => {
    db.calls.push(table);
    if (db.errors[table]) return Promise.resolve({ data: null, error: { message: db.errors[table] }, count: null });
    if (table === "profiles") return Promise.resolve({ data: db.profile, error: db.profile ? null : { message: "none" } });
    const rows = db.tables[table] || [];
    return Promise.resolve({ data: rows, error: null, count: rows.length });
  };
  const b = new Proxy({}, {
    get(_, prop) {
      if (prop === "then") return (res, rej) => run().then(res, rej);
      if (prop === "single") return () => run();
      return () => b;
    },
  });
  return b;
}
export const fakeClient = {
  from: builder,
  auth: {
    getSession: async () => ({ data: { session: db.session }, error: null }),
    onAuthStateChange: (callback) => {
  db.authListeners.push(callback);

  return {
    data: {
      subscription: {
        unsubscribe() {
          db.authListeners = db.authListeners.filter(
            (listener) => listener !== callback
          );
        },
      },
    },
  };
},
    signInWithPassword: async () => ({ error: { message: "Invalid login credentials" } }),
    signOut: async () => ({ error: null }),
    updateUser: async () => ({ error: null }),
  },
  storage: { from: () => ({ upload: async () => ({ error: null }), getPublicUrl: () => ({ data: { publicUrl: "x" } }), remove: async () => ({ error: null }) }) },
  functions: { invoke: async () => ({ data: { users: [] }, error: null }) },
};
export function emitAuthEvent(event, session) {
  db.session = session;

  db.authListeners.forEach((callback) => {
    callback(event, session);
  });
}