// auth.js (front) - client JWT for backend
window.ClientAuth = (() => {
  const KEY = 'access_dashboard_jwt';

  function setToken(t){ localStorage.setItem(KEY, t); }
  function getToken(){ return localStorage.getItem(KEY); }
  function clear(){ localStorage.removeItem(KEY); }

  async function login(username, password){
    const r = await fetch('/api/auth/login', {
      method:'POST',
      headers:{ 'Content-Type':'application/json' },
      body: JSON.stringify({ username, password })
    });
    if(!r.ok) return { ok:false, error: (await r.json()).error || 'Login failed' };
    const { token, user } = await r.json();
    setToken(token);
    return { ok:true, user };
  }

  async function me(){
    const t = getToken();
    if(!t) return null;
    const r = await fetch('/api/auth/me', { headers:{ Authorization:`Bearer ${t}` } });
    if(!r.ok) return null;
    return (await r.json()).user;
  }

  function authHeader(){
    const t = getToken();
    return t ? { Authorization:`Bearer ${t}` } : {};
  }

  function requireAuthOrRedirect(){
    if(!getToken()){ window.location.replace('login.html'); return false; }
    return true;
  }

  function logout(){ clear(); }

  return { login, me, authHeader, requireAuthOrRedirect, logout, getToken };
})();
