/**
 * QUIET WIRING — 2D Animated Cozy Flat-Vector Game
 * 960x540 logical canvas scaled crisply for all screens.
 */
(() => {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const W = 960;
  const H = 540;
  const FLOOR_Y = 420;

  const audio = window.cozyAudio;

  // UI elements
  const titleOverlay = document.getElementById('title-overlay');
  const modalOverlay = document.getElementById('modal-overlay');
  const modalCard = document.getElementById('modal-card');
  const stampFlash = document.getElementById('stamp-flash');
  const stampBox = document.getElementById('stamp-box');
  const subtitleText = document.getElementById('subtitle-text');
  const interactBtn = document.getElementById('interact-btn');
  const interactLabel = document.getElementById('interact-label');
  const chapterPill = document.getElementById('chapter-pill');
  const chapterName = document.getElementById('chapter-name');
  const stampChips = document.getElementById('stamp-chips');
  const dbHud = document.getElementById('db-hud');
  const dbNum = document.getElementById('db-num');
  const soundBtn = document.getElementById('sound-btn');
  const soundLabel = document.getElementById('sound-label');

  // Game State
  let started = false;
  let paused = false;
  let scene = 1; // 1 bedroom17, 2 clinic20, 3 street24, 4 bedroom33
  let time = 0;
  let stepAccum = 0;
  let labels = [];

  // Scene flags
  let lampOn = true;
  let fogLevel = 0; // 0..1
  let bottleDone = false;
  let ritualDone = false;
  let sunrise = 0; // 0..1 in scene 4
  let breakthroughDone = false;

  // Player
  const player = {
    x: 470,
    y: FLOOR_Y,
    vx: 0,
    facing: 1,
    walkPhase: 0,
    targetX: null,
    pendingAction: null,
    expression: 'calm' // calm | tired | worried | smile
  };

  // Input
  const keys = { left: false, right: false };

  // Raindrops & Particles
  const rain = Array.from({ length: 85 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    len: 14 + Math.random() * 14,
    spd: 7 + Math.random() * 5
  }));

  const cityBuildings = [
    { x: 0, w: 46, h: 120 },
    { x: 42, w: 58, h: 175 },
    { x: 96, w: 42, h: 105 },
    { x: 134, w: 66, h: 205 },
    { x: 196, w: 48, h: 145 },
    { x: 240, w: 56, h: 188 }
  ];

  const cars = [
    { x: -120, speed: 2.3, color: '#e37b66', y: 392 },
    { x: 1050, speed: -3.0, color: '#4eb09f', y: 406 }
  ];

  let noiseBubbles = [];
  let sparkles = [];

  /* ---------------- Helpers ---------------- */

  function setSubtitle(html) {
    subtitleText.innerHTML = html;
  }

  function addStampChip(name) {
    if (labels.includes(name)) return;
    labels.push(name);
    renderStampChips(false);
  }

  function renderStampChips(crossed = false) {
    stampChips.innerHTML = '';
    labels.forEach((l) => {
      const span = document.createElement('span');
      span.className = 'stamp-chip' + (crossed ? ' crossed' : '');
      span.textContent = l;
      stampChips.appendChild(span);
    });
  }

  function triggerStamp(text, cb) {
    stampBox.textContent = text;
    stampFlash.classList.remove('hidden');
    void stampFlash.offsetWidth;
    audio.stamp();
    addStampChip(text);
    setTimeout(() => {
      stampFlash.classList.add('hidden');
      if (cb) cb();
    }, 1500);
  }

  function spawnSparkles(cx, cy, count = 28) {
    const colors = ['#f2be63', '#4eb09f', '#fff3c4', '#e37b66'];
    for (let i = 0; i < count; i++) {
      sparkles.push({
        x: cx,
        y: cy,
        vx: (Math.random() - 0.5) * 7,
        vy: (Math.random() - 0.7) * 6,
        r: 2.5 + Math.random() * 3.5,
        life: 1,
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }
  }

  /* ---------------- Scene Setup ---------------- */

  function loadScene(n) {
    scene = n;
    player.targetX = null;
    player.pendingAction = null;
    dbHud.classList.add('hidden');
    audio.setStreetNoise(0);

    if (n === 1) {
      chapterPill.textContent = 'AGE 17';
      chapterName.textContent = 'The Rainy Bedroom';
      player.x = 460;
      player.facing = 1;
      player.expression = 'calm';
      fogLevel = 0;
      bottleDone = false;
      sunrise = 0;
      audio.setRain(0.09);
      setSubtitle('Everyone said it was trauma. Walk to the <em>bottle on the desk</em>.');
    } else if (n === 2) {
      chapterPill.textContent = 'AGE 20';
      chapterName.textContent = 'The Clinic Room';
      player.x = 180;
      player.facing = 1;
      player.expression = 'tired';
      fogLevel = 0;
      ritualDone = false;
      audio.setRain(0.05);
      setSubtitle('Count to three so things feel safe. Walk to the <em>ringing phone</em>.');
    } else if (n === 3) {
      chapterPill.textContent = 'AGE 24';
      chapterName.textContent = 'Too Loud Outside';
      player.x = 120;
      player.facing = 1;
      player.expression = 'worried';
      fogLevel = 0;
      audio.setRain(0.08);
      audio.setStreetNoise(0.11);
      dbHud.classList.remove('hidden');
      noiseBubbles = [
        { id: 1, text: 'CAR HORNS', x: 250, y: 210, alive: true, phase: 0 },
        { id: 2, text: 'FOOTSTEPS', x: 430, y: 265, alive: true, phase: 1.4 },
        { id: 3, text: 'SMALL TALK', x: 615, y: 195, alive: true, phase: 2.3 },
        { id: 4, text: 'BRIGHT LIGHTS', x: 755, y: 250, alive: true, phase: 3.1 }
      ];
      updateDbHud();
      setSubtitle('Tap each <em>noise bubble</em> to quiet the street — then walk home.');
    } else if (n === 4) {
      chapterPill.textContent = 'AGE 33';
      chapterName.textContent = 'Morning Light';
      player.x = 240;
      player.facing = 1;
      player.expression = breakthroughDone ? 'smile' : 'calm';
      fogLevel = 0;
      sunrise = breakthroughDone ? 1 : 0.08;
      audio.setRain(breakthroughDone ? 0 : 0.04);
      setSubtitle('Nine years later, learning to code. Walk to the <em>laptop desk</em>.');
    }
  }

  function updateDbHud() {
    const alive = noiseBubbles.filter((b) => b.alive).length;
    const db = Math.round(24 + (alive / 4) * 72);
    dbNum.textContent = `${db} dB`;
    dbNum.classList.toggle('quiet', alive <= 1);
    audio.setStreetNoise((alive / 4) * 0.12);
    if (alive === 0) {
      setSubtitle('Quiet at last. Walk to the <em>glowing doorway</em> on the right.');
    }
  }

  /* ---------------- Hotspots per Scene ---------------- */

  function getHotspots() {
    if (scene === 1) {
      return [
        {
          id: 'lamp',
          x: 410,
          w: 70,
          label: lampOn ? 'DIM LAMP' : 'TURN ON LAMP',
          act: () => {
            lampOn = !lampOn;
            audio.click();
            setSubtitle(lampOn ? 'Soft amber light warms the room.' : 'Just city rain and quiet shadows.');
          }
        },
        {
          id: 'bottle',
          x: 785,
          w: 95,
          label: bottleDone ? 'OPEN DOOR →' : 'PRESCRIPTION',
          act: () => {
            if (!bottleDone) {
              openBottleModal();
            } else {
              loadScene(2);
            }
          }
        },
        {
          id: 'window',
          x: 205,
          w: 120,
          label: 'LOOK OUTSIDE',
          act: () => {
            audio.click();
            setSubtitle('The city glows through the rain. It feels a million miles away.');
          }
        }
      ];
    }

    if (scene === 2) {
      return [
        {
          id: 'phone',
          x: 540,
          w: 110,
          label: ritualDone ? 'TALK AGAIN' : 'RINGING PHONE',
          act: () => openRitualModal()
        },
        {
          id: 'door',
          x: 845,
          w: 90,
          label: ritualDone ? 'STEP OUTSIDE →' : 'DOOR LOCKED',
          act: () => {
            if (!ritualDone) {
              audio.click();
              setSubtitle('Answer the <em>ringing phone</em> first.');
            } else {
              loadScene(3);
            }
          }
        }
      ];
    }

    if (scene === 3) {
      return [
        {
          id: 'home',
          x: 870,
          w: 90,
          label: 'GO HOME →',
          act: () => {
            const alive = noiseBubbles.filter((b) => b.alive).length;
            if (alive > 0) {
              audio.click();
              setSubtitle(`Still too loud (${alive} left). Tap the noise bubbles first.`);
            } else {
              triggerStamp('BPD', () => loadScene(4));
            }
          }
        }
      ];
    }

    if (scene === 4) {
      return [
        {
          id: 'desk',
          x: 745,
          w: 120,
          label: breakthroughDone ? 'OPEN EPILOGUE' : 'OPEN LAPTOP',
          act: () => {
            if (breakthroughDone) {
              openEpilogueModal();
            } else {
              openVisualGraphModal();
            }
          }
        }
      ];
    }

    return [];
  }

  function findNearbyHotspot() {
    const spots = getHotspots();
    let best = null;
    let bestDist = 82;
    for (const s of spots) {
      const d = Math.abs(player.x - s.x);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best;
  }

  /* ---------------- Modals (Story Mini-Games) ---------------- */

  function openModal(html) {
    paused = true;
    modalCard.innerHTML = html;
    modalOverlay.classList.remove('hidden');
  }

  function closeModal() {
    paused = false;
    modalOverlay.classList.add('hidden');
  }

  function openBottleModal() {
    openModal(`
      <span class="eyebrow">AGE 17 · PRESCRIPTION #01</span>
      <h2>The First Fog</h2>
      <p>You took the pills for one week. Everything turned heavy, blurry, and slow — like moving underwater.</p>
      <div class="btn-pair">
        <button id="m-try" class="ghost-btn" type="button">Feel the fog</button>
        <button id="m-stop" class="primary-btn" type="button">Set bottle aside</button>
      </div>
    `);
    document.getElementById('m-try').addEventListener('click', () => {
      audio.click();
      fogLevel = 0.72;
      player.expression = 'tired';
      closeModal();
      setSubtitle('Everything feels dimmed and heavy. Walk back to the <em>bottle</em> to stop.');
    });
    document.getElementById('m-stop').addEventListener('click', () => {
      audio.click();
      fogLevel = 0.15;
      bottleDone = true;
      closeModal();
      triggerStamp('DEPRESSION', () => {
        fogLevel = 0;
        setSubtitle('First label stamped. Go back to the <em>right side</em> to continue.');
      });
    });
  }

  function openRitualModal() {
    let expected = 1;
    let cycles = 0;
    openModal(`
      <span class="eyebrow">AGE 20 · COUNT TO THREE</span>
      <h2>Quiet the Tension</h2>
      <p>Tap <strong>1 → 2 → 3</strong> twice (or press keys 1, 2, 3) to steady yourself before answering the doctor.</p>
      <div class="ritual-row">
        <button class="ritual-btn target" data-n="1" type="button">1</button>
        <button class="ritual-btn" data-n="2" type="button">2</button>
        <button class="ritual-btn" data-n="3" type="button">3</button>
      </div>
      <div id="r-status" style="font-family:var(--font-mono);font-size:0.72rem;color:var(--ink-dim);">CYCLE 0 / 2</div>
      <div id="r-call" class="hidden">
        <div class="quote-pill">
          "Other patients don't call my phone. It feels like you're taking advantage of my approach.
          Only call if you decide to continue."
        </div>
        <button id="r-hangup" class="primary-btn" type="button">Hang up</button>
      </div>
    `);

    const rBtns = Array.from(modalCard.querySelectorAll('.ritual-btn'));
    const status = document.getElementById('r-status');
    const callBox = document.getElementById('r-call');

    const step = (n) => {
      if (n !== expected) return;
      audio.tick(n);
      rBtns[n - 1].classList.remove('target');
      rBtns[n - 1].classList.add('done');
      if (n === 3) {
        cycles += 1;
        status.textContent = `CYCLE ${cycles} / 2`;
        if (cycles >= 2) {
          callBox.classList.remove('hidden');
          window.removeEventListener('keydown', onKey);
        } else {
          expected = 1;
          setTimeout(() => {
            rBtns.forEach((b) => b.classList.remove('done'));
            rBtns[0].classList.add('target');
          }, 220);
        }
      } else {
        expected = n + 1;
        rBtns[n].classList.add('target');
      }
    };

    const onKey = (e) => {
      if (e.key === '1' || e.key === '2' || e.key === '3') step(Number(e.key));
    };
    window.addEventListener('keydown', onKey);

    rBtns.forEach((b) => b.addEventListener('click', () => step(Number(b.dataset.n))));
    document.getElementById('r-hangup').addEventListener('click', () => {
      window.removeEventListener('keydown', onKey);
      ritualDone = true;
      closeModal();
      triggerStamp('OCD', () => {
        setSubtitle('Walk to the <em>clinic door</em> on the right.');
      });
    });
  }

  function openVisualGraphModal() {
    const nodes = [
      { id: 'input', step: '01', title: 'INPUT', ex: 'countdown(3)', x: 18, y: 30 },
      { id: 'check', step: '02', title: 'BASE CASE', ex: 'n === 0?', x: 50, y: 24 },
      { id: 'call', step: '03', title: 'CALL SELF', ex: 'n - 1', x: 82, y: 48 },
      { id: 'stack', step: '04', title: 'UNWIND', ex: '3→2→1', x: 50, y: 76 },
      { id: 'out', step: '05', title: 'OUTPUT', ex: 'done!', x: 18, y: 72 }
    ];
    const edges = [
      ['input', 'check'],
      ['check', 'call'],
      ['call', 'stack'],
      ['stack', 'out']
    ];

    openModal(`
      <span class="eyebrow">AGE 33 · YOUR WAY OF LEARNING</span>
      <h2>Connect the Visual Map</h2>
      <p>No walls of text to memorize. Tap <strong>01 → 02 → 03 → 04 → 05</strong> and watch it click.</p>
      <div class="graph-board" id="g-board">
        <svg class="graph-svg" id="g-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
          ${edges
            .map(([a, b]) => {
              const na = nodes.find((n) => n.id === a);
              const nb = nodes.find((n) => n.id === b);
              return `<line class="g-hint-line" x1="${na.x}" y1="${na.y}" x2="${nb.x}" y2="${nb.y}" />`;
            })
            .join('')}
        </svg>
        ${nodes
          .map(
            (n) => `
          <button class="g-node" type="button" data-id="${n.id}" style="left:${n.x}%;top:${n.y}%">
            <small>${n.step}</small>
            <span>${n.title}</span>
            <em>${n.ex}</em>
          </button>`
          )
          .join('')}
      </div>
      <div id="g-hint" style="font-family:var(--font-mono);font-size:0.7rem;color:var(--amber);">
        Start at 01 · INPUT
      </div>
    `);

    const svg = document.getElementById('g-svg');
    const hint = document.getElementById('g-hint');
    const gBtns = Array.from(modalCard.querySelectorAll('.g-node'));
    let step = 0;

    gBtns.find((b) => b.dataset.id === 'input').classList.add('target');

    gBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const [from, to] = edges[step] || [];
        if (!from) return;
        const id = btn.dataset.id;

        if (step === 0 && id === 'input') {
          btn.classList.remove('target');
          btn.classList.add('linked');
          gBtns.find((b) => b.dataset.id === to).classList.add('target');
          audio.chime(0);
          hint.textContent = 'Now tap 02 · BASE CASE';
          return;
        }

        if (id === to && gBtns.find((b) => b.dataset.id === from).classList.contains('linked')) {
          const na = nodes.find((n) => n.id === from);
          const nb = nodes.find((n) => n.id === to);
          const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
          line.setAttribute('class', 'g-live-line');
          line.setAttribute('x1', String(na.x));
          line.setAttribute('y1', String(na.y));
          line.setAttribute('x2', String(nb.x));
          line.setAttribute('y2', String(nb.y));
          svg.appendChild(line);

          btn.classList.remove('target');
          btn.classList.add('linked');
          step += 1;
          audio.chime(step);

          if (step >= edges.length) {
            hint.textContent = 'It clicked. Sunrise is here.';
            breakthroughDone = true;
            audio.sunriseChord();
            audio.setRain(0);
            setTimeout(() => {
              closeModal();
              player.expression = 'smile';
              renderStampChips(true);
              spawnSparkles(740, 300, 40);
              setSubtitle('<em>You were never behind.</em> You just learn differently.');
              setTimeout(() => openEpilogueModal(), 1600);
            }, 900);
          } else {
            const nextId = edges[step][1];
            const nextNode = nodes.find((n) => n.id === nextId);
            gBtns.find((b) => b.dataset.id === nextId).classList.add('target');
            hint.textContent = `Now tap ${nextNode.step} · ${nextNode.title}`;
          }
        }
      });
    });
  }

  function openEpilogueModal() {
    const all = [...labels, '"BROKEN"'];
    openModal(`
      <span class="eyebrow">EPILOGUE · AGE 33</span>
      <h2>Different Wiring, Not Broken</h2>
      <p>Tap each old label to peel it away.</p>
      <div class="ep-stickers">
        ${all.map((l) => `<button class="ep-sticker" type="button">${l}</button>`).join('')}
      </div>
      <p style="font-size:0.86rem;">
        Question any label that doesn't fit. Learn the way <em>your</em> mind maps the world.
      </p>
      <div class="btn-pair">
        <button id="ep-share" class="primary-btn" type="button">Copy share link</button>
        <button id="ep-replay" class="ghost-btn" type="button">Play again</button>
      </div>
    `);

    modalCard.querySelectorAll('.ep-sticker').forEach((s) => {
      s.addEventListener('click', () => {
        s.classList.add('peeled');
        audio.chime(3);
      });
    });
    document.getElementById('ep-share').addEventListener('click', () => {
      const txt = `I just played QUIET WIRING — a cozy 2D animated game about misdiagnosis and discovering how your brain learns. ${window.location.href}`;
      navigator.clipboard?.writeText(txt).catch(() => {});
      document.getElementById('ep-share').textContent = 'Copied!';
    });
    document.getElementById('ep-replay').addEventListener('click', () => {
      labels = [];
      renderStampChips(false);
      breakthroughDone = false;
      closeModal();
      loadScene(1);
    });
  }

  /* ---------------- Drawing Functions ---------------- */

  function drawWindowSkyline(wx, wy, ww, wh, warmMix = 0) {
    // Sky gradient (night plum -> golden sunrise)
    const sky = ctx.createLinearGradient(wx, wy, wx, wy + wh);
    sky.addColorStop(0, warmMix > 0.3 ? '#f4b56a' : '#231b2e');
    sky.addColorStop(1, warmMix > 0.3 ? '#ffe5a3' : '#4d3550');
    ctx.fillStyle = sky;
    ctx.fillRect(wx, wy, ww, wh);

    // Subtle rising sun
    if (warmMix > 0.1) {
      ctx.fillStyle = `rgba(255, 240, 178, ${warmMix * 0.9})`;
      ctx.beginPath();
      ctx.arc(wx + ww * 0.55, wy + wh - warmMix * 95, 42, 0, Math.PI * 2);
      ctx.fill();
    }

    // City buildings
    cityBuildings.forEach((b, idx) => {
      const bx = wx + b.x;
      const by = wy + wh - b.h;
      ctx.fillStyle = warmMix > 0.4 ? '#5a4354' : idx % 2 === 0 ? '#1b1424' : '#241a30';
      ctx.fillRect(bx, by, b.w, b.h);

      // Lit windows
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 3; c++) {
          const lit = (idx * 7 + r * 3 + c * 5) % 4 !== 0;
          if (!lit) continue;
          ctx.fillStyle =
            (r + c + idx) % 7 === 0
              ? '#e37b96'
              : (r + idx) % 5 === 0
              ? '#7ce0e0'
              : '#f4c76b';
          ctx.fillRect(bx + 7 + c * 14, by + 12 + r * 20, 7, 10);
        }
      }
    });

    // Diagonal rain inside window
    const rainAlpha = Math.max(0, 0.38 * (1 - warmMix * 1.1));
    if (rainAlpha > 0.01) {
      ctx.strokeStyle = `rgba(220, 232, 248, ${rainAlpha})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (const d of rain) {
        const rx = wx + (d.x % ww);
        const ry = wy + (d.y % wh);
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4, ry + d.len);
      }
      ctx.stroke();
    }

    // Window frame & mullions
    ctx.strokeStyle = '#3c2a33';
    ctx.lineWidth = 8;
    ctx.strokeRect(wx, wy, ww, wh);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(wx + ww / 2, wy);
    ctx.lineTo(wx + ww / 2, wy + wh);
    ctx.moveTo(wx, wy + wh * 0.55);
    ctx.lineTo(wx + ww, wy + wh * 0.55);
    ctx.stroke();

    // Warm curtains
    ctx.fillStyle = '#c47b56';
    ctx.fillRect(wx - 22, wy - 6, 30, wh + 18);
    ctx.fillRect(wx + ww - 8, wy - 6, 30, wh + 18);
  }

  function drawBedroom(warmMix = 0) {
    // Wall
    ctx.fillStyle = warmMix > 0.4 ? '#84655c' : '#5e4351';
    ctx.fillRect(0, 0, W, FLOOR_Y);

    // Subtle baseboard
    ctx.fillStyle = '#3f2c34';
    ctx.fillRect(0, FLOOR_Y - 14, W, 14);

    // Wooden floor planks
    ctx.fillStyle = warmMix > 0.4 ? '#8a6049' : '#6b493b';
    ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
    ctx.strokeStyle = 'rgba(30, 18, 14, 0.22)';
    ctx.lineWidth = 2;
    for (let y = FLOOR_Y + 24; y < H; y += 26) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Rug with coral trim
    ctx.fillStyle = '#73535b';
    ctx.fillRect(360, FLOOR_Y + 12, 430, 48);
    ctx.strokeStyle = '#d9836a';
    ctx.lineWidth = 3;
    ctx.strokeRect(366, FLOOR_Y + 18, 418, 36);

    // Window with city skyline
    drawWindowSkyline(75, 92, 265, 240, warmMix);

    // Framed geometric mountain art
    ctx.fillStyle = '#f2e8dc';
    ctx.fillRect(635, 118, 92, 112);
    ctx.fillStyle = '#4eb09f';
    ctx.fillRect(645, 128, 72, 92);
    ctx.fillStyle = '#e37b66';
    ctx.beginPath();
    ctx.moveTo(645, 200);
    ctx.lineTo(681, 148);
    ctx.lineTo(717, 200);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2d4e54';
    ctx.fillRect(645, 200, 72, 20);

    // Floor Lamp + Light cone
    ctx.fillStyle = '#2e2228';
    ctx.fillRect(408, 222, 6, FLOOR_Y - 222);
    ctx.fillRect(390, FLOOR_Y - 6, 42, 8);
    if (lampOn || warmMix > 0.3) {
      const cone = ctx.createRadialGradient(411, 215, 8, 411, 275, 185);
      cone.addColorStop(0, 'rgba(255, 228, 138, 0.36)');
      cone.addColorStop(1, 'rgba(255, 228, 138, 0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.arc(411, 275, 185, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = lampOn ? '#ffe17d' : '#7a6f67';
    ctx.beginPath();
    ctx.moveTo(382, 224);
    ctx.lineTo(440, 224);
    ctx.lineTo(426, 178);
    ctx.lineTo(396, 178);
    ctx.closePath();
    ctx.fill();

    // Cozy bed with teal blanket
    ctx.fillStyle = '#756f75';
    ctx.fillRect(488, 290, 20, 130); // headboard
    ctx.fillStyle = '#ebe4dc';
    ctx.fillRect(508, 344, 178, 36); // sheet
    ctx.fillStyle = '#45a898';
    ctx.beginPath();
    ctx.moveTo(508, 344);
    ctx.quadraticCurveTo(590, 326, 686, 352);
    ctx.lineTo(686, 405);
    ctx.lineTo(508, 405);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3b2b28';
    ctx.fillRect(508, 402, 178, 18);

    // Side Desk (bottle in Ch1, glowing laptop in Ch4)
    ctx.fillStyle = '#4d3228';
    ctx.fillRect(720, 345, 135, 12);
    ctx.fillRect(732, 357, 10, 65);
    ctx.fillRect(833, 357, 10, 65);

    if (scene === 1) {
      // Pill bottle glow
      ctx.fillStyle = bottleDone ? '#788488' : '#ebe4dc';
      ctx.fillRect(775, 319, 20, 26);
      ctx.fillStyle = '#e37b66';
      ctx.fillRect(773, 314, 24, 6);
    } else if (scene === 4) {
      // Laptop with glowing screen
      ctx.fillStyle = '#25212b';
      ctx.fillRect(752, 304, 64, 41);
      ctx.fillStyle = breakthroughDone ? '#ffe082' : '#4eb09f';
      ctx.fillRect(757, 309, 54, 31);
      ctx.fillStyle = '#8b8394';
      ctx.fillRect(744, 341, 80, 5);
    }

    // Golden sunrise wash sweeping across room in scene 4
    if (warmMix > 0.05) {
      const sun = ctx.createLinearGradient(75, 100, 760, 460);
      sun.addColorStop(0, `rgba(255, 218, 122, ${warmMix * 0.28})`);
      sun.addColorStop(1, 'rgba(255, 218, 122, 0)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawClinic() {
    ctx.fillStyle = '#424952';
    ctx.fillRect(0, 0, W, FLOOR_Y);
    ctx.fillStyle = '#31373e';
    ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);

    // Wall clock
    ctx.fillStyle = '#ece6da';
    ctx.beginPath();
    ctx.arc(320, 145, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2a2e33';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(320, 145);
    ctx.lineTo(320 + Math.cos(time * 0.7) * 20, 145 + Math.sin(time * 0.7) * 20);
    ctx.stroke();

    // Desk
    ctx.fillStyle = '#5c4b41';
    ctx.fillRect(430, 326, 220, 14);
    ctx.fillRect(444, 340, 12, 82);
    ctx.fillRect(624, 340, 12, 82);

    // Ringing Phone
    const jitter = !ritualDone ? Math.sin(time * 28) * 2.2 : 0;
    ctx.fillStyle = '#cf4a46';
    ctx.fillRect(520 + jitter, 304, 42, 22);
    ctx.fillStyle = '#2b2226';
    ctx.fillRect(516 + jitter, 298, 50, 9);

    // Clinic Door
    ctx.fillStyle = ritualDone ? '#4eb09f' : '#30363d';
    ctx.fillRect(805, 195, 86, FLOOR_Y - 195);
    ctx.fillStyle = '#f2be63';
    ctx.beginPath();
    ctx.arc(822, 315, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawStreet() {
    // Night sky
    const sky = ctx.createLinearGradient(0, 0, 0, 360);
    sky.addColorStop(0, '#181422');
    sky.addColorStop(1, '#3a2c44');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, FLOOR_Y);

    // Distant city silhouettes
    for (let i = 0; i < 12; i++) {
      const bx = i * 86;
      const bh = 120 + ((i * 53) % 135);
      ctx.fillStyle = i % 2 === 0 ? '#20192b' : '#2a2038';
      ctx.fillRect(bx, FLOOR_Y - bh - 40, 80, bh + 40);
      ctx.fillStyle = '#f2be63';
      for (let w = 0; w < 3; w++) {
        if ((i + w) % 2 === 0) ctx.fillRect(bx + 14 + w * 22, FLOOR_Y - bh - 12, 9, 14);
      }
    }

    // Wet asphalt
    ctx.fillStyle = '#23232c';
    ctx.fillRect(0, FLOOR_Y - 30, W, H - FLOOR_Y + 30);

    // Street lamps
    [160, 480, 800].forEach((lx) => {
      ctx.fillStyle = '#1b1a22';
      ctx.fillRect(lx, 175, 6, FLOOR_Y - 175);
      const glow = ctx.createRadialGradient(lx + 3, 180, 5, lx + 3, 210, 120);
      glow.addColorStop(0, 'rgba(242, 190, 99, 0.34)');
      glow.addColorStop(1, 'rgba(242, 190, 99, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx + 3, 210, 120, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe394';
      ctx.beginPath();
      ctx.arc(lx + 3, 178, 9, 0, Math.PI * 2);
      ctx.fill();
    });

    // Passing cars
    cars.forEach((c) => {
      c.x += c.speed;
      if (c.speed > 0 && c.x > W + 140) c.x = -140;
      if (c.speed < 0 && c.x < -140) c.x = W + 140;
      ctx.fillStyle = c.color;
      ctx.fillRect(c.x, c.y - 26, 92, 24);
      ctx.fillRect(c.x + 18, c.y - 44, 52, 18);
      ctx.fillStyle = '#1c1b22';
      ctx.beginPath();
      ctx.arc(c.x + 20, c.y, 10, 0, Math.PI * 2);
      ctx.arc(c.x + 72, c.y, 10, 0, Math.PI * 2);
      ctx.fill();
    });

    // Home doorway glow on far right
    const allQuiet = noiseBubbles.every((b) => !b.alive);
    ctx.fillStyle = allQuiet ? '#f2be63' : '#4a3d4d';
    ctx.fillRect(855, 290, 70, 120);

    // Rain overlay
    ctx.strokeStyle = 'rgba(220, 232, 248, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const d of rain) {
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - 5, d.y + d.len);
    }
    ctx.stroke();

    // Floating Noise Bubbles
    noiseBubbles.forEach((b) => {
      if (!b.alive) return;
      const by = b.y + Math.sin(time * 2.5 + b.phase) * 9;
      const pulse = 36 + Math.sin(time * 4 + b.phase) * 6;
      ctx.strokeStyle = 'rgba(227, 123, 102, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(b.x, by, pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#f4ece3';
      ctx.beginPath();
      ctx.roundRect(b.x - 58, by - 16, 116, 32, 16);
      ctx.fill();
      ctx.fillStyle = '#241b24';
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(b.text, b.x, by + 4);
    });
  }

  function drawCharacter() {
    const walking = Math.abs(player.vx) > 0.2;
    const bob = walking ? Math.abs(Math.sin(player.walkPhase * 2)) * 4 : Math.sin(time * 2) * 1.4;
    const legSwing = walking ? Math.sin(player.walkPhase) * 14 : 0;

    ctx.save();
    ctx.translate(player.x, player.y);

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 26, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, -bob);

    // Legs
    ctx.strokeStyle = '#33364a';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-7, -42);
    ctx.lineTo(-10 - legSwing, -4);
    ctx.moveTo(7, -42);
    ctx.lineTo(10 + legSwing, -4);
    ctx.stroke();

    // Hoodie torso
    ctx.fillStyle = '#6f3f3a';
    ctx.beginPath();
    ctx.roundRect(-24, -104, 48, 66, 14);
    ctx.fill();

    // Hoodie strings
    ctx.strokeStyle = '#e8dfd5';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -96);
    ctx.lineTo(-6, -78);
    ctx.moveTo(6, -96);
    ctx.lineTo(6, -80);
    ctx.stroke();

    // Head
    ctx.fillStyle = '#f5eadb';
    ctx.beginPath();
    ctx.arc(0, -124, 24, 0, Math.PI * 2);
    ctx.fill();

    // Eyes (blink occasionally)
    const blink = Math.sin(time * 1.3) > 0.96;
    const lookX = player.facing * 4;
    ctx.fillStyle = '#241c1d';
    if (blink) {
      ctx.fillRect(-10 + lookX, -126, 6, 2);
      ctx.fillRect(4 + lookX, -126, 6, 2);
    } else {
      ctx.beginPath();
      ctx.arc(-7 + lookX, -126, 2.8, 0, Math.PI * 2);
      ctx.arc(7 + lookX, -126, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mouth expression
    ctx.strokeStyle = '#241c1d';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    if (player.expression === 'smile') {
      ctx.arc(lookX, -119, 7, 0.15, Math.PI - 0.15);
    } else if (player.expression === 'tired' || player.expression === 'worried') {
      ctx.moveTo(-5 + lookX, -115);
      ctx.lineTo(5 + lookX, -115);
    } else {
      ctx.arc(lookX, -118, 5, 0.3, Math.PI - 0.3);
    }
    ctx.stroke();

    ctx.restore();
  }

  function drawHotspotMarkers() {
    getHotspots().forEach((s) => {
      const pulse = 6 + Math.sin(time * 3.5) * 2.5;
      ctx.fillStyle = 'rgba(242, 190, 99, 0.9)';
      ctx.beginPath();
      ctx.arc(s.x, 286, pulse * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(242, 190, 99, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, 286, pulse + 4, 0, Math.PI * 2);
      ctx.stroke();
    });
  }

  /* ---------------- Main Loop ---------------- */

  function update() {
    time += 0.016;

    // Rain motion
    for (const d of rain) {
      d.x -= d.spd * 0.25;
      d.y += d.spd;
      if (d.y > H) {
        d.y = -20;
        d.x = Math.random() * (W + 100);
      }
    }

    // Sunrise transition in scene 4
    if (scene === 4 && breakthroughDone && sunrise < 1) {
      sunrise = Math.min(1, sunrise + 0.012);
    }

    if (started && !paused) {
      const maxSpd = fogLevel > 0.4 ? 1.8 : 3.6;
      let move = 0;
      if (keys.left) {
        move = -1;
        player.targetX = null;
        player.pendingAction = null;
      } else if (keys.right) {
        move = 1;
        player.targetX = null;
        player.pendingAction = null;
      } else if (player.targetX !== null) {
        const diff = player.targetX - player.x;
        if (Math.abs(diff) > 8) {
          move = Math.sign(diff);
        } else {
          player.targetX = null;
          if (player.pendingAction) {
            const fn = player.pendingAction;
            player.pendingAction = null;
            fn();
          }
        }
      }

      player.vx = move * maxSpd;
      player.x = Math.max(60, Math.min(W - 60, player.x + player.vx));

      if (move !== 0) {
        player.facing = move;
        player.walkPhase += 0.16 * (fogLevel > 0.4 ? 0.6 : 1);
        stepAccum += 1;
        if (stepAccum % 20 === 0) audio.step();
      }

      // Nearby interact prompt
      const near = findNearbyHotspot();
      if (near) {
        interactBtn.classList.remove('hidden');
        interactLabel.textContent = near.label;
      } else {
        interactBtn.classList.add('hidden');
      }
    } else {
      interactBtn.classList.add('hidden');
    }

    // Sparkles
    sparkles = sparkles.filter((p) => p.life > 0);
    sparkles.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.12;
      p.life -= 0.016;
    });
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    if (scene === 1) drawBedroom(0);
    else if (scene === 2) drawClinic();
    else if (scene === 3) drawStreet();
    else if (scene === 4) drawBedroom(sunrise);

    drawHotspotMarkers();
    drawCharacter();

    // Fog overlay for medication effect
    if (fogLevel > 0.01) {
      ctx.fillStyle = `rgba(28, 34, 44, ${fogLevel * 0.65})`;
      ctx.fillRect(0, 0, W, H);
    }

    // Sparkles
    sparkles.forEach((p) => {
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function loop() {
    update();
    render();
    requestAnimationFrame(loop);
  }

  /* ---------------- Input Handlers ---------------- */

  document.getElementById('btn-play').addEventListener('click', () => {
    audio.init();
    audio.click();
    audio.startRain(0.09);
    titleOverlay.classList.add('hidden');
    started = true;
    loadScene(1);
  });

  soundBtn.addEventListener('click', () => {
    const on = audio.toggle();
    soundBtn.setAttribute('aria-pressed', String(on));
    soundLabel.textContent = on ? 'RAIN ON' : 'RAIN OFF';
  });

  interactBtn.addEventListener('click', () => {
    const near = findNearbyHotspot();
    if (near) near.act();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') keys.left = true;
    if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keys.right = true;
    if ((e.key.toLowerCase() === 'e' || e.key === ' ') && started && !paused) {
      const near = findNearbyHotspot();
      if (near) {
        e.preventDefault();
        near.act();
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') keys.left = false;
    if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keys.right = false;
  });

  // Canvas click: pop noise bubble in Ch3, or click hotspot / walk to floor
  canvas.addEventListener('pointerdown', (e) => {
    if (!started || paused) return;
    const r = canvas.getBoundingClientRect();
    const cx = ((e.clientX - r.left) / r.width) * W;
    const cy = ((e.clientY - r.top) / r.height) * H;

    if (scene === 3) {
      for (const b of noiseBubbles) {
        if (!b.alive) continue;
        const by = b.y + Math.sin(time * 2.5 + b.phase) * 9;
        if (Math.abs(cx - b.x) < 62 && Math.abs(cy - by) < 28) {
          b.alive = false;
          audio.chime(noiseBubbles.filter((n) => !n.alive).length);
          spawnSparkles(b.x, by, 14);
          updateDbHud();
          return;
        }
      }
    }

    const clickedSpot = getHotspots().find((s) => Math.abs(cx - s.x) < 55);
    if (clickedSpot) {
      player.targetX = clickedSpot.x;
      player.pendingAction = clickedSpot.act;
    } else {
      player.targetX = Math.max(60, Math.min(W - 60, cx));
      player.pendingAction = null;
    }
  });

  // Touch buttons
  const bindHold = (id, key) => {
    const el = document.getElementById(id);
    el.addEventListener('pointerdown', () => (keys[key] = true));
    el.addEventListener('pointerup', () => (keys[key] = false));
    el.addEventListener('pointerleave', () => (keys[key] = false));
  };
  bindHold('touch-left', 'left');
  bindHold('touch-right', 'right');

  // Start idle cozy animation immediately behind title screen
  loadScene(1);
  loop();
})();
