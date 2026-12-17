// The cabinet power-up: insert coin → CRT turn-on → boot log → logo slam.
const CAB = `<svg viewBox="0 0 760 900"><defs>
<linearGradient id="cb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1170"/><stop offset="1" stop-color="#0d0530"/></linearGradient>
<linearGradient id="side" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff2e88"/><stop offset="1" stop-color="#a259ff"/></linearGradient>
<filter id="gl"><feGaussianBlur stdDeviation="6"/></filter></defs>
<path d="M90 40 L670 40 L700 120 L660 600 L720 660 L720 880 L40 880 L40 660 L100 600 L60 120 Z" fill="url(#cb)" stroke="url(#side)" stroke-width="8"/>
<path d="M90 40 L670 40 L700 120 L660 600 L720 660 L720 880 L40 880 L40 660 L100 600 L60 120 Z" fill="none" stroke="#ff2e88" stroke-width="10" filter="url(#gl)" opacity=".7"/>
<rect x="110" y="62" width="540" height="130" rx="18" fill="#0a0420" stroke="#00e5ff" stroke-width="5"/>
<text x="380" y="148" text-anchor="middle" font-family="Monoton" font-size="52" fill="#dcfdff" style="filter:drop-shadow(0 0 10px #00e5ff)">COUCH CLASH</text>
<rect x="140" y="230" width="480" height="370" rx="26" fill="#05010f" stroke="#3b2380" stroke-width="10"/>
<path d="M100 640 L660 640 L700 700 L60 700 Z" fill="#2b1470" stroke="#ff2e88" stroke-width="4"/>
<circle cx="200" cy="668" r="20" fill="#ff2e88"/><rect x="194" y="668" width="12" height="30" fill="#555"/>
<circle cx="470" cy="672" r="16" fill="#00e5ff"/><circle cx="520" cy="664" r="16" fill="#ffe600"/><circle cx="570" cy="672" r="16" fill="#b6ff00"/>
<rect x="320" y="760" width="120" height="70" rx="10" fill="#120734" stroke="#ffe600" stroke-width="4"/><rect x="372" y="772" width="16" height="44" rx="4" fill="#ffe600"><animate attributeName="opacity" values="1;.3;1" dur="1.2s" repeatCount="indefinite"/></rect>
</svg>`;

export function runBoot(el, sound, done) {
  el.innerHTML = `<div class="cab">${CAB}<div class="screen"><div><div class="coin">INSERT COIN</div><div class="sub">click or press any key to power up</div></div></div></div><div class="hint">Tip: press F for full screen · M mutes sound</div>`;
  let started = false;
  const go = () => {
    if (started) return; started = true;
    sound.unlock(); sound.play('coin');
    const scr = el.querySelector('.screen');
    scr.innerHTML = `<div class="crtline"></div>`;
    const line = scr.firstChild;
    line.animate([{ transform: 'scaleX(0)', opacity: 1 }, { transform: 'scaleX(1)', opacity: 1, offset: 0.5 }, { transform: 'scaleX(1)', opacity: 0 }], { duration: 650, easing: 'ease-out', fill: 'forwards' });
    scr.animate([{ background: '#05010f' }, { background: '#05010f', offset: 0.45 }, { background: '#d8fff4' }, { background: '#05010f' }], { duration: 700 });
    setTimeout(() => sound.play('power'), 200);
    const lines = ['COUCH CLASH OS  v1.0', '> waking up the neon ........ OK', '> tuning 14 phone links ...... OK', '> polishing the rope .......... OK', '> walking 14 dogs ............ OK', '> priming the bomb ........... OK', '> calibrating chaos .......... 100%', '', 'READY PLAYERS'];
    setTimeout(() => {
      scr.innerHTML = `<div class="bootlog"></div><div class="bar"><i></i></div>`;
      const log = scr.querySelector('.bootlog'), bar = scr.querySelector('.bar i');
      let i = 0;
      const iv = setInterval(() => {
        log.textContent += (i ? '\n' : '') + lines[i]; sound.play('boot', { i });
        bar.style.width = Math.round(((i + 1) / lines.length) * 100) + '%';
        if (++i >= lines.length) {
          clearInterval(iv);
          setTimeout(() => {
            sound.play('logo');
            el.classList.add('gone');
            done();
            setTimeout(() => el.remove(), 900);
          }, 450);
        }
      }, 210);
    }, 700);
  };
  el.addEventListener('click', go);
  addEventListener('keydown', go, { once: true });
  // Kiosk mode: /tv?auto skips the coin (no sound until a key is pressed)
  if (new URLSearchParams(location.search).has('auto')) setTimeout(go, 300);
}
