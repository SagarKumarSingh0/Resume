/*!
 * page-swarm.js — drop-in "agents building the page live" effect.
 * No dependencies. Add to any page:
 *   <script src="page-swarm.js" data-agents="6" data-speed="1"></script>
 * Put it in <head> (best, no flash) or at the end of <body>.
 * Options (data- attributes): agents (1-12), speed (1 = normal), max (max elements, default 80), scroll ("false" to disable auto-scroll)
 */
(function () {
  if (window.__pageSwarm) return;
  window.__pageSwarm = true;

  var me = document.currentScript;
  var cfg = (me && me.dataset) || {};
  var N = Math.min(12, Math.max(1, +cfg.agents || 6));
  var SPEED = +cfg.speed || 1;
  var MAX = +cfg.max || 80;
  var AUTOSCROLL = cfg.scroll !== 'false';

  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var SEL = 'h1,h2,h3,h4,h5,h6,p,li,img,video,button,a,input,textarea,blockquote,figure,table';
  // >>> Cursor + selection box color. Change ONLY this line. <<<
  var COLOR = '#8cabdb';

  var html = document.documentElement;
  var style = document.createElement('style');
  style.textContent =
    'html.psw-pre :is(' + SEL + '){opacity:0!important}' +
    '[data-psw=h]{opacity:0!important}' +
    '[data-psw=v]{transition:opacity .6s ease}' +
    '.psw-layer{position:absolute;left:0;top:0;width:100%;pointer-events:none;z-index:2147483646;overflow:hidden;transition:opacity .6s}' +
    '.psw-cur{position:absolute;left:0;top:0;transition:transform .8s cubic-bezier(.4,0,.2,1);will-change:transform}' +
    '.psw-cur svg{display:block;filter:drop-shadow(0 1px 2px rgba(0,0,0,.4))}' +
    '.psw-box{position:absolute;border:1px solid;box-sizing:border-box;opacity:0;transition:opacity .2s}' +
    '.psw-box i{position:absolute;width:6px;height:6px;background:#fff;border:1px solid ' + COLOR + ';box-sizing:border-box}' +
    '.psw-box i:nth-child(1){left:-4px;top:-4px}.psw-box i:nth-child(2){right:-4px;top:-4px}' +
    '.psw-box i:nth-child(3){left:-4px;bottom:-4px}.psw-box i:nth-child(4){right:-4px;bottom:-4px}' +
    '.psw-box em{position:absolute;left:50%;bottom:-22px;transform:translateX(-50%);font:600 10px/1.4 system-ui,sans-serif;color:#fff;padding:1px 5px;border-radius:3px;white-space:nowrap;font-style:normal}';
  (document.head || html).appendChild(style);
  html.classList.add('psw-pre');

  var layer, stopped = false, started = false;

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function revealAll() {
    stopped = true;
    [].forEach.call(document.querySelectorAll('[data-psw]'), function (e) { e.removeAttribute('data-psw'); });
    html.classList.remove('psw-pre');
    if (layer) layer.remove();
  }

  function start() {
    if (started) return;
    started = true;
    try { build(); } catch (err) { revealAll(); }
  }

  function build() {
    var all = [].slice.call(document.querySelectorAll(SEL));
    var els = all.filter(function (e) {
      var r = e.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) return false;
      for (var c = e; c && c !== document.body; c = c.parentElement) {
        if (getComputedStyle(c).position === 'fixed') return false;
      }
      return true;
    });
    // keep outermost blocks only (skip e.g. an <a> inside a <li>)
    var set = new Set(els);
    els = els.filter(function (e) {
      for (var p = e.parentElement; p; p = p.parentElement) if (set.has(p)) return false;
      return true;
    }).slice(0, MAX);

    if (!els.length) { html.classList.remove('psw-pre'); return; }

    els.forEach(function (e) { e.setAttribute('data-psw', 'h'); });
    html.classList.remove('psw-pre');

    layer = document.createElement('div');
    layer.className = 'psw-layer';
    layer.style.height = Math.max(html.scrollHeight, innerHeight) + 'px';
    html.appendChild(layer);

    var front = -1;
    var queue = els.map(function (_, i) { return i; });


    function makeBox(x, y, w, h, color) {
      var b = document.createElement('div');
      b.className = 'psw-box';
      b.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px;border-color:' + color;
      b.innerHTML = '<i></i><i></i><i></i><i></i><em style="background:' + color + '">' + Math.round(w) + ' × ' + Math.round(h) + '</em>';
      layer.appendChild(b);
      b.getBoundingClientRect();
      b.style.opacity = 1;
      return b;
    }

    function agent(n) {
      var color = COLOR;
      var cur = document.createElement('div');
      cur.className = 'psw-cur';
      cur.innerHTML = '<svg width="18" height="22" viewBox="0 0 18 22"><path d="M1.5 1.5v16.2l4.6-4.3 2.9 6.6 3-1.3-2.9-6.5 6.3-.2z" fill="' + color + '" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>';
      cur.style.transform = 'translate(' + (Math.random() * innerWidth) + 'px,' + (scrollY + Math.random() * innerHeight) + 'px)';
      layer.appendChild(cur);

      return (async function () {
        await sleep(n * 250 / SPEED);
        while (queue.length && !stopped) {
          var i = queue.shift(), el = els[i];
          var r = el.getBoundingClientRect();
          var x = r.left + scrollX, y = r.top + scrollY;
          if (AUTOSCROLL && i > front) {
            front = i;
            if (r.top < 80 || r.top > innerHeight - 160) {
              scrollTo({ top: Math.max(0, y - innerHeight * 0.3), behavior: 'smooth' });
            }
          }
          cur.style.transform = 'translate(' + (x - 2) + 'px,' + (y - 2) + 'px)';
          await sleep(800 / SPEED);
          if (stopped) return;
          var b = makeBox(x, y, r.width, r.height, color);
          await sleep(350 / SPEED);
          if (stopped) return;
          el.setAttribute('data-psw', 'v');
          b.style.opacity = 0;
          setTimeout(function (e, bx) {
            e.removeAttribute('data-psw');
            bx.remove();
          }.bind(null, el, b), 700);
          await sleep((150 + Math.random() * 250) / SPEED);
        }
      })();
    }

    var jobs = [];
    for (var n = 0; n < N; n++) jobs.push(agent(n));
    Promise.all(jobs).then(function () {
      if (stopped) return;
      layer.style.opacity = 0;
      setTimeout(revealAll, 800);
    });

    // failsafe: never leave the page hidden
    setTimeout(revealAll, 45000 / SPEED);
  }

  if (document.readyState === 'complete') start();
  else {
    window.addEventListener('load', start);
    setTimeout(start, 3000); // don't wait forever for slow images
  }
})();



particlesJS("particles-js", {
  "particles": {
    "number": { "value": 80, "density": { "enable": true, "value_area": 800 } },
    "color": { "value": "#5d9cec" },
    "shape": { "type": "circle" },
    "opacity": { "value": 0.5, "random": false },
    "size": { "value": 3, "random": true },
    "line_linked": { "enable": true, "distance": 150, "color": "#5d9cec", "opacity": 0.4, "width": 1 },
    "move": { "enable": true, "speed": 2, "direction": "none", "random": false, "straight": false, "out_mode": "out", "bounce": false }
  },
  "interactivity": {
    "detect_on": "canvas",
    "events": {
      "onhover": { "enable": true, "mode": "grab" },
      "onclick": { "enable": true, "mode": "push" },
      "resize": true
    },
    "modes": {
      "grab": { "distance": 140, "line_linked": { "opacity": 1 } },
      "push": { "particles_nb": 4 }
    }
  },
  "retina_detect": true
});

const buttons = document.querySelectorAll('.tab-button');
buttons.forEach(button => {
  button.addEventListener('click', () => {
    document.querySelector('.tab-button.active').classList.remove('active');
    button.classList.add('active');
    button.classList.add('pulse');
    setTimeout(() => {
      button.classList.remove('pulse');
    }, 2000);
    const sectionId = button.getAttribute('data-section');
    document.getElementById(sectionId).scrollIntoView({ behavior: 'smooth' });
  });
});

const contactForm = document.getElementById('contact-form');
contactForm.addEventListener('submit', (e) => {
  e.preventDefault();

  const submitBtn = contactForm.querySelector('button[type="submit"]');
  submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sending...';
  submitBtn.disabled = true;

  const formData = new FormData(contactForm);

  fetch(contactForm.action, {
    method: 'POST',
    body: formData,
    headers: {
      'Accept': 'application/json'
    }
  })
  .then(response => response.json().then(data => ({ ok: response.ok, data })))
  .then(({ ok, data }) => {
    if (ok && String(data.success) === 'true') {
      submitBtn.innerHTML = '<i class="fas fa-check"></i> Sent!';
      submitBtn.style.background = '#4CAF50';
      contactForm.reset();

      const nextUrl = contactForm.querySelector('input[name="_next"]').value;
      if (nextUrl) {
        setTimeout(() => {
          window.location.href = nextUrl;
        }, 2000);
      }
    } else {
      throw new Error(data.message || 'Message was not sent');
    }
  })
  .catch(error => {
    submitBtn.innerHTML = '<i class="fas fa-exclamation-circle"></i> Error';
    submitBtn.style.background = '#f44336';
    console.error('Error:', error);
  })
  .finally(() => {
    setTimeout(() => {
      submitBtn.innerHTML = 'Send Message';
      submitBtn.style.background = 'linear-gradient(135deg, #5d9cec 0%, #4a89dc 100%)';
      submitBtn.disabled = false;
    }, 3000);
  });
});

const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
    }
  });
}, { threshold: 0.1 });

document.querySelectorAll('section').forEach(section => {
  observer.observe(section);
});
