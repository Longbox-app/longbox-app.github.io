// Supabase-Attrappe für Tests: Daten liegen im Testprozess (fetch an http://mock.test/...)
(function () {
  const call = (p, b) => fetch('http://mock.test/' + p, { method: 'POST', body: JSON.stringify(b) }).then(r => r.json());
  window.supabase = { createClient(url, key, opt) {
    const SK = (opt && opt.auth && opt.auth.storageKey) || 'sb';
    let sess = JSON.parse(localStorage.getItem(SK) || 'null'); const cbs = [];
    const emit = (ev, s) => { sess = s; s ? localStorage.setItem(SK, JSON.stringify(s)) : localStorage.removeItem(SK); cbs.forEach(f => f(ev, s)); };
    window.__emit = emit;
    const auth = {
      async getSession() { return { data: { session: sess } }; },
      onAuthStateChange(f) { cbs.push(f); setTimeout(() => f('INITIAL_SESSION', sess), 0); return { data: { subscription: { unsubscribe() {} } } }; },
      async signInWithPassword(c) { const r = await call('login', c); if (r.error) return { error: r.error }; emit('SIGNED_IN', r.session); return { data: r, error: null }; },
      async signUp(c) { const r = await call('signup', c); return r.error ? { data: {}, error: r.error } : { data: { session: null }, error: null }; },
      async signOut() { emit('SIGNED_OUT', null); return {}; },
      async resetPasswordForEmail(e) { window.__reset = e; return { error: null }; },
      async updateUser(u) { const r = await call('pw', { uid: sess && sess.user.id, pw: u.password }); return r; }
    };
    function from(t) {
      const q = { uid: () => sess && sess.user.id };
      return {
        select(cols) { const st = { t, gt: null, a: 0, b: 999, eq: {} }; const o = {
          gt(c, v) { st.gt = v; return o; }, order() { return o; }, range(a, b) { st.a = a; st.b = b; return o; },
          eq(c, v) { st.eq[c] = v; return o; }, limit(n) { st.b = n - 1; return o; },
          then(res, rej) { return call('select', { uid: q.uid(), ...st }).then(res, rej); } }; return o; },
        update(set) { return { eq(c, v) { return call('fbupd', { uid: q.uid(), t, id: v, set }); } }; },
        delete() { return { eq(c, v) { return call('fbdel', { uid: q.uid(), t, id: v }); } }; },
        upsert(rows) { return { select() { return { then(res, rej) { return call('upsert', { uid: q.uid(), rows }).then(res, rej); } }; } }; }
      };
    }
    const rpc = (name, args) => call('rpc', { uid: sess && sess.user.id, name, args });
    return { auth, from, rpc };
  } };
})();
