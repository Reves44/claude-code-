// <script src="https://YOUR-SITE/widget.js" data-company="company-name" data-color="#2b3fc4" defer></script>
(() => {
  const me = document.currentScript; if (!me || !me.dataset.company) return;
  const origin = new URL(me.src).origin, color = /^#[0-9a-f]{6}$/i.test(me.dataset.color || '') ? me.dataset.color : '#2b3fc4';
  const v = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)), ink = v[0] * .299 + v[1] * .587 + v[2] * .114 > 150 ? '#111' : '#fff';
  const label = me.dataset.label || 'Chat with us', side = me.dataset.side === 'left' ? 'left' : 'right';
  const go = () => {
    const host = document.createElement('div'), root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>
      button{position:fixed;${side}:20px;bottom:20px;z-index:2147483000;border:0;border-radius:8px;padding:14px 20px;font:600 16px/1.2 system-ui,sans-serif;background:${color};color:${ink};cursor:pointer;box-shadow:0 6px 20px #0004}
      button:focus-visible{outline:3px solid ${color};outline-offset:3px}
      iframe{position:fixed;${side}:20px;bottom:80px;z-index:2147483000;width:min(390px,calc(100vw - 24px));height:min(620px,calc(100dvh - 100px));border:0;border-radius:12px;background:#fff;box-shadow:0 12px 40px #0005}
      iframe[hidden]{display:none}@media(max-width:480px){iframe{${side}:12px}}</style><button type="button" aria-expanded="false"></button>`;
    const b = root.querySelector('button'); let f; b.textContent = label;
    b.onclick = () => {
      if (!f) { f = document.createElement('iframe'); f.title = label; f.src = `${origin}/c/${encodeURIComponent(me.dataset.company)}`; f.hidden = true; root.append(f); }
      f.hidden = !f.hidden; b.setAttribute('aria-expanded', String(!f.hidden)); b.textContent = f.hidden ? label : 'Close chat';
    };
    document.body.append(host);
  };
  document.body ? go() : addEventListener('DOMContentLoaded', go);
})();
