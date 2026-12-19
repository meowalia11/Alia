/* db.js — shared login gate for all pages */
(function () {
  const SUPABASE_URL = 'https://npszsaagwtzxyifiobib.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_ewy4wgagfpkXRmCtJMWsjw_pCy5o1jI';
  const FAKE_DOMAIN  = '@alia-site.com';

  // Reload = log out, EXCEPT when the in-page refresh button was used
  const KEEP_KEY = 'keep-session-once';
  const keepSession = sessionStorage.getItem(KEEP_KEY) === '1';
  sessionStorage.removeItem(KEEP_KEY);              // the flag works only once
  const navType = (performance.getEntriesByType('navigation')[0] || {}).type;
  if (navType === 'reload' && !keepSession) {
    Object.keys(sessionStorage)
      .filter(k => k.startsWith('sb-'))
      .forEach(k => sessionStorage.removeItem(k));
  }

  // Session lives in sessionStorage: it is erased when the tab/browser is closed
  const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { storage: window.sessionStorage }
  });

  // Expose the working client under both names
  window.sb = sb;
  window.supabaseClient = sb;   // ← ده اللي كان مكسور قبل كده

  const root = document.documentElement;
  root.classList.add('gate-locked');            // hides the page before it even renders

  const css = document.createElement('style');
  css.textContent = `
    html.gate-locked body > *:not(#gate){ display:none !important; }
    #gate{
      position:fixed; inset:0; z-index:9999; display:flex; align-items:center; justify-content:center; padding:24px;
      font-family:'Outfit','Cairo',sans-serif; color:#5A2233;
      background:radial-gradient(circle at 15% 10%,#FBDCE4,transparent 55%),
                 radial-gradient(circle at 90% 85%,#F3B8C9,transparent 50%),#FFF3EC;
    }
    #gate form{
      width:100%; max-width:340px; text-align:center; background:#FFFBF8;
      border:1.5px solid #F3B8C9; border-radius:22px; padding:32px 24px;
      box-shadow:0 20px 40px -20px rgba(90,34,51,.25);
    }
    #gate .g-heart{ font-size:30px; color:#D9436C; margin-bottom:8px; }
    #gate .g-title{ font-family:'Fraunces','El Messiri',serif; font-size:22px; margin:0 0 18px; }
    #gate input{
      width:100%; padding:13px 16px; margin-bottom:10px; border-radius:14px; text-align:center;
      border:1.5px solid #F3B8C9; background:#FFF3EC; color:#5A2233; font:16px 'Outfit','Cairo',sans-serif; outline:none;
    }
    #gate input:focus{ border-color:#D9436C; }
    #gate button{
      width:100%; padding:13px; border:0; border-radius:999px; background:#D9436C; color:#FFF9F6;
      font:600 14.5px 'Outfit',sans-serif; cursor:pointer;
    }
    #gate button:disabled{ opacity:.6; }
    #gate .g-msg{ min-height:18px; margin:12px 0 0; font-size:12.5px; color:#B92F58; }
    #gate-out{
      position:fixed; bottom:calc(12px + env(safe-area-inset-bottom,0px)); left:12px; z-index:60;
      padding:6px 12px; border-radius:999px; border:1.5px solid #F3B8C9; background:#FFFBF8;
      color:#7A3247; font:500 11.5px 'Outfit',sans-serif; opacity:.7; cursor:pointer;
    }
          #gate-refresh{
      position:fixed; bottom:calc(12px + env(safe-area-inset-bottom,0px)); right:12px; z-index:60;
      width:34px; height:34px; padding:0; border-radius:50%; border:1.5px solid #F3B8C9; background:#FFFBF8;
      color:#7A3247; font:600 16px/1 'Outfit',sans-serif; opacity:.7; cursor:pointer;
      display:flex; align-items:center; justify-content:center;
    }
    #gate-refresh:active{ transform:scale(.92); }
  `;
  document.head.appendChild(css);

  let gate = null;

  function buildGate() {
    if (gate) return;
    gate = document.createElement('div');
    gate.id = 'gate';
    gate.innerHTML = `
      <form id="gateForm">
        <div class="g-heart">♥</div>
        <div class="g-title">who's there?</div>
        <input id="gateUser" type="text" placeholder="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required>
        <input id="gatePass" type="password" placeholder="password" autocomplete="current-password" required>
        <button type="submit" id="gateBtn">enter</button>
        <p class="g-msg" id="gateMsg"></p>
      </form>`;
    document.body.prepend(gate);

    gate.querySelector('#gateForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = gate.querySelector('#gateBtn'), msg = gate.querySelector('#gateMsg');
      btn.disabled = true; msg.textContent = '';
      const { error } = await sb.auth.signInWithPassword({
        email: gate.querySelector('#gateUser').value.trim().toLowerCase() + FAKE_DOMAIN,
        password: gate.querySelector('#gatePass').value
      });
      if (error) { msg.textContent = 'wrong username or password'; btn.disabled = false; }
    });
  }

  function addLogout() {
    if (document.getElementById('gate-out')) return;
    const b = document.createElement('button');
    b.id = 'gate-out'; b.type = 'button'; b.textContent = 'log out';
    b.addEventListener('click', () => sb.auth.signOut());
    document.body.appendChild(b);
  }
    function addRefresh() {
    if (document.getElementById('gate-refresh')) return;
    const b = document.createElement('button');
    b.id = 'gate-refresh'; b.type = 'button'; b.textContent = '↻';
    b.setAttribute('aria-label', 'refresh page');
    b.addEventListener('click', () => {
      try { sessionStorage.setItem(KEEP_KEY, '1'); } catch (e) {}
      location.reload();
    });
    document.body.appendChild(b);
  }

    function render(session) {
    if (session) {
      root.classList.remove('gate-locked');
      if (gate) { gate.remove(); gate = null; }
      addLogout();
      addRefresh();
    } else {
      document.getElementById('gate-out')?.remove();
      document.getElementById('gate-refresh')?.remove();
      root.classList.add('gate-locked');
      buildGate();
    }
  }

  const ready = new Promise(r =>
    document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', r) : r());

  ready.then(() => sb.auth.getSession().then(({ data }) => render(data.session)));
  sb.auth.onAuthStateChange((_e, session) => ready.then(() => render(session)));
})();
