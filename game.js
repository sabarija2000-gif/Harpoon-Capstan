(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");

  const modePill = document.getElementById("mode-pill");
  const linePill = document.getElementById("line-pill");
  const bridgePill = document.getElementById("bridge-pill");
  const currentPill = document.getElementById("current-pill");
  const chainPill = document.getElementById("chain-pill");
  const bargePill = document.getElementById("barge-pill");
  const promptEl = document.getElementById("interaction-prompt");
  const stepBridgeEl = document.getElementById("step-bridge");
  const stepChainEl = document.getElementById("step-chain");
  const stepCapstansEl = document.getElementById("step-capstans");
  const stepBargeEl = document.getElementById("step-barge");
  const victoryOverlay = document.getElementById("victory-overlay");
  const restartBtn = document.getElementById("restart-btn");

  const WORLD = {
    width: canvas.width,
    height: canvas.height,
    deck: {
      x: 170,
      y: 95,
      w: 620,
      h: 390,
      padding: 26,
    },
  };

  const capstans = [
    {
      id: "North Capstan",
      x: 470,
      y: 175,
      drumRadius: 22,
      barLength: 54,
      barCount: 4,
      interactRadius: 88,
      angle: 0,
      angularVelocity: 0,
      maxSpinSpeed: 1.9,
      lineProgress: 0,
      windRate: 0.24,
      anchorOffsetY: -40,
      tension: 0,
      snapped: false,
    },
    {
      id: "Center Capstan",
      x: 525,
      y: 290,
      drumRadius: 22,
      barLength: 54,
      barCount: 4,
      interactRadius: 88,
      angle: 0.2,
      angularVelocity: 0,
      maxSpinSpeed: 1.9,
      lineProgress: 0,
      windRate: 0.24,
      anchorOffsetY: 0,
      tension: 0,
      snapped: false,
    },
    {
      id: "South Capstan",
      x: 470,
      y: 405,
      drumRadius: 22,
      barLength: 54,
      barCount: 4,
      interactRadius: 88,
      angle: 0.4,
      angularVelocity: 0,
      maxSpinSpeed: 1.9,
      lineProgress: 0,
      windRate: 0.24,
      anchorOffsetY: 40,
      tension: 0,
      snapped: false,
    },
  ];

  // Deck anchor cleats guiding each capstan line over the hull rail.
  const deckAnchors = [
    { x: WORLD.deck.x + WORLD.deck.w - 6, y: 175, capstanIndex: 0 },
    { x: WORLD.deck.x + WORLD.deck.w - 6, y: 290, capstanIndex: 1 },
    { x: WORLD.deck.x + WORLD.deck.w - 6, y: 405, capstanIndex: 2 },
  ];

  const player = {
    x: 310,
    y: 290,
    radius: 15,
    speed: 220,
    facing: 0,
    walkPhase: 0,
    moving: false,
    onCapstan: false,
    activeCapstanIndex: -1,
    grabbedBarIndex: 0,
    carryingBlockId: null,
  };

  // Paired moving bridge anchor slots spanning a narrow deck channel near the bow.
  const bridge = {
    slotA: { x: 650, y: 175, radius: 26, blockId: null },
    slotB: { x: 750, y: 175, radius: 26, blockId: null },
    baseY: 175,
    moveRange: 48,
    moveSpeed: 1.35,
    movePhase: 0,
    state: "inactive", // "inactive" | "formed" | "repelled"
    pulse: 0,
  };

  // Opposite-polarity blocks (+ / -) the player can pick up and place with F.
  // Form a valid alternating chain across the bridge slots (+ - + - or - + - +).
  const blocks = [
    { id: "pos-1", polarity: "+", x: 265, y: 175, size: 32, slot: null },
    { id: "neg-1", polarity: "-", x: 265, y: 405, size: 32, slot: null },
    { id: "pos-2", polarity: "+", x: 345, y: 405, size: 32, slot: null },
    { id: "neg-2", polarity: "-", x: 345, y: 175, size: 32, slot: null },
  ];

  // Heavy barge convoy hauled one by one from the right edge into the destination berth.
  const barge = {
    startX: 915,
    destX: 830,
    x: 915,
    y: 290,
    w: 76,
    h: 120,
    delivered: false,
    bobPhase: 0,
    number: 1,
    total: 3,
  };

  // Storm rain streaks & lightning flash timer.
  const rainDrops = Array.from({ length: 55 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    len: 14 + Math.random() * 14,
    speed: 360 + Math.random() * 200,
  }));
  let lightningAlpha = 0;
  let lightningTimer = 5;

  // Giant sky-whale gliding past the cloud dock, creating a wake current.
  const skyWhale = {
    x: -180,
    y: 72,
    speed: 44,
    phase: 0,
  };

  // Changing cloud currents that push the barge and drift across the sky/water.
  const currentDirections = [
    { name: "East", arrow: "→", vx: 1, vy: 0 },
    { name: "South-East", arrow: "↘", vx: 0.7, vy: 0.7 },
    { name: "North", arrow: "↑", vx: 0, vy: -1 },
    { name: "West", arrow: "←", vx: -1, vy: 0 },
    { name: "South", arrow: "↓", vx: 0, vy: 1 },
  ];
  const cloudCurrent = {
    index: 0,
    timer: 0,
    interval: 7,
    strength: 38,
    vx: 1,
    vy: 0,
    gustActive: false,
    gustTimer: 0,
  };
  const clouds = Array.from({ length: 10 }, (_, i) => ({
    x: (i * 110) % canvas.width,
    y: 45 + ((i * 73) % (canvas.height - 90)),
    w: 90 + (i % 3) * 35,
    h: 22 + (i % 2) * 10,
    speed: 0.75 + (i % 4) * 0.2,
  }));

  // Moving storm cloud obstacles that drift across the deck and push the player back.
  const stormObstacles = [
    { x: 380, y: 155, radius: 26, vx: 62, vy: 18 },
    { x: 560, y: 315, radius: 28, vx: -54, vy: 22 },
    { x: 390, y: 420, radius: 24, vx: 48, vy: -20 },
  ];

  // Unstable floating platforms that shake and briefly submerge after the player stands on them.
  const unstablePlatforms = [
    { x: 360, y: 290, w: 62, h: 48, stability: 1, submerged: false, respawnTimer: 0, bobOffset: 0 },
    { x: 590, y: 290, w: 62, h: 48, stability: 1, submerged: false, respawnTimer: 0, bobOffset: 1.7 },
    { x: 590, y: 400, w: 62, h: 48, stability: 1, submerged: false, respawnTimer: 0, bobOffset: 3.1 },
  ];

  // Moving platform with a timed chain connection terminal on the port side.
  const movingPlatform = {
    x: 205,
    y: 290,
    w: 58,
    h: 72,
    minY: 165,
    maxY: 415,
    speed: 62,
    dir: 1,
  };

  const timedChain = {
    active: false,
    remaining: 0,
    duration: 8.0,
    interactRadius: 88,
  };

  const keys = new Set();
  let time = 0;
  let lastTime = performance.now();

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
      event.preventDefault();
    }

    if (!event.repeat && (key === "e" || key === " ")) {
      toggleCapstan();
    }
    if (!event.repeat && key === "f") {
      toggleBlockCarry();
    }
    if (!event.repeat && key === "c") {
      toggleTimedChain();
    }
    if (!event.repeat && key === "r" && puzzleComplete) {
      resetPuzzle();
    }
    if (!event.repeat && key === "q") {
      quickRetether();
    }

    keys.add(key);
  });

  window.addEventListener("keyup", (event) => {
    keys.delete(event.key.toLowerCase());
  });

  window.addEventListener("blur", () => {
    keys.clear();
  });

  function getDistance(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  function getNearestCapstanIndex() {
    let bestIndex = -1;
    let bestDist = Infinity;
    for (let i = 0; i < capstans.length; i++) {
      const dist = getDistance(player.x, player.y, capstans[i].x, capstans[i].y);
      if (dist <= capstans[i].interactRadius && dist < bestDist) {
        bestDist = dist;
        bestIndex = i;
      }
    }
    return bestIndex;
  }

  function isNearCapstan() {
    return getNearestCapstanIndex() !== -1;
  }

  function getBarTip(cap, index) {
    const angle = cap.angle + (index * Math.PI * 2) / cap.barCount;
    return {
      x: cap.x + Math.cos(angle) * cap.barLength,
      y: cap.y + Math.sin(angle) * cap.barLength,
      angle,
    };
  }

  let puzzleComplete = false;
  let chainEverConnected = false;

  restartBtn.addEventListener("click", resetPuzzle);

  function resetPuzzle() {
    puzzleComplete = false;
    chainEverConnected = false;
    victoryOverlay.hidden = true;

    player.x = 310;
    player.y = 290;
    player.onCapstan = false;
    player.activeCapstanIndex = -1;
    player.carryingBlockId = null;

    for (const cap of capstans) {
      cap.lineProgress = 0;
      cap.angularVelocity = 0;
      cap.tension = 0;
      cap.snapped = false;
    }
    capstans[0].angle = 0;
    capstans[1].angle = 0.2;
    capstans[2].angle = 0.4;

    bridge.slotA.blockId = null;
    bridge.slotB.blockId = null;
    bridge.state = "inactive";

    blocks[0].x = 265;
    blocks[0].y = 175;
    blocks[0].slot = null;
    blocks[1].x = 265;
    blocks[1].y = 405;
    blocks[1].slot = null;
    blocks[2].x = 345;
    blocks[2].y = 405;
    blocks[2].slot = null;
    blocks[3].x = 345;
    blocks[3].y = 175;
    blocks[3].slot = null;

    timedChain.active = false;
    timedChain.remaining = 0;

    barge.x = barge.startX;
    barge.y = 290;
    barge.delivered = false;
    barge.number = 1;
    lightningAlpha = 0;
  }

  function quickRetether() {
    // Reconnect any snapped cable immediately; otherwise swap/equalize tether tension.
    let fixedAny = false;
    for (const cap of capstans) {
      if (cap.snapped) {
        cap.snapped = false;
        cap.tension = 0.15;
        fixedAny = true;
      }
    }
    if (!fixedAny) {
      const avg = (capstans[0].tension + capstans[1].tension) / 2;
      capstans[0].tension = avg * 0.5;
      capstans[1].tension = avg * 0.5;
      // Quickly reposition the deck anchor cleats slightly inward/outward to relieve stress.
      const tempY = deckAnchors[0].y;
      deckAnchors[0].y = deckAnchors[1].y;
      deckAnchors[1].y = tempY;
    }
  }

  function isNearMovingPlatform() {
    return (
      getDistance(player.x, player.y, movingPlatform.x, movingPlatform.y) <=
      timedChain.interactRadius
    );
  }

  function toggleTimedChain() {
    if (player.onCapstan || !isNearMovingPlatform()) return;
    if (timedChain.active) {
      timedChain.active = false;
      timedChain.remaining = 0;
    } else {
      timedChain.active = true;
      timedChain.remaining = timedChain.duration;
      chainEverConnected = true;
    }
  }

  function getNearestBlock(maxDist = 54) {
    let best = null;
    let bestDist = maxDist;
    for (const block of blocks) {
      if (block.id === player.carryingBlockId) continue;
      const dist = getDistance(player.x, player.y, block.x, block.y);
      if (dist <= bestDist) {
        bestDist = dist;
        best = block;
      }
    }
    return best;
  }

  function getNearestSlot(x, y, maxDist = 48) {
    const slots = [bridge.slotA, bridge.slotB];
    let best = null;
    let bestDist = maxDist;
    for (const slot of slots) {
      const dist = getDistance(x, y, slot.x, slot.y);
      if (dist <= bestDist) {
        bestDist = dist;
        best = slot;
      }
    }
    return best;
  }

  function evaluateBridge() {
    const blockA = blocks.find((b) => b.id === bridge.slotA.blockId);
    const blockB = blocks.find((b) => b.id === bridge.slotB.blockId);

    if (!blockA || !blockB) {
      bridge.state = "inactive";
      return;
    }

    if (blockA.polarity !== blockB.polarity) {
      bridge.state = "formed";
    } else {
      bridge.state = "repelled";
    }
  }

  function toggleBlockCarry() {
    if (player.onCapstan) return;

    if (player.carryingBlockId) {
      const block = blocks.find((b) => b.id === player.carryingBlockId);
      if (block) {
        const dropX = player.x + Math.cos(player.facing) * 28;
        const dropY = player.y + Math.sin(player.facing) * 28;
        const slot = getNearestSlot(dropX, dropY, 54);

        if (slot && !slot.blockId) {
          block.x = slot.x;
          block.y = slot.y;
          block.slot = slot === bridge.slotA ? "A" : "B";
          slot.blockId = block.id;
        } else {
          block.x = Math.max(
            WORLD.deck.x + 28,
            Math.min(WORLD.deck.x + WORLD.deck.w - 28, dropX)
          );
          block.y = Math.max(
            WORLD.deck.y + 28,
            Math.min(WORLD.deck.y + WORLD.deck.h - 28, dropY)
          );
          block.slot = null;
        }
      }
      player.carryingBlockId = null;
      evaluateBridge();
      return;
    }

    const nearest = getNearestBlock();
    if (!nearest) return;

    // Detach from bridge slot if picked up from one.
    if (nearest.slot === "A") bridge.slotA.blockId = null;
    if (nearest.slot === "B") bridge.slotB.blockId = null;
    nearest.slot = null;

    player.carryingBlockId = nearest.id;
    evaluateBridge();
  }

  function toggleCapstan() {
    if (player.onCapstan) {
      const active = capstans[player.activeCapstanIndex];
      if (active) active.angularVelocity = 0;
      player.onCapstan = false;
      player.activeCapstanIndex = -1;
      return;
    }

    const nearestIndex = getNearestCapstanIndex();
    if (player.carryingBlockId || nearestIndex === -1) return;

    const cap = capstans[nearestIndex];
    // Latch onto whichever capstan bar tip is closest to the player.
    let bestIndex = 0;
    let bestDist = Infinity;
    for (let i = 0; i < cap.barCount; i++) {
      const tip = getBarTip(cap, i);
      const dist = getDistance(player.x, player.y, tip.x, tip.y);
      if (dist < bestDist) {
        bestDist = dist;
        bestIndex = i;
      }
    }

    player.onCapstan = true;
    player.activeCapstanIndex = nearestIndex;
    player.grabbedBarIndex = bestIndex;
  }

  function getMoveInput() {
    let ix = 0;
    let iy = 0;
    if (keys.has("w") || keys.has("arrowup")) iy -= 1;
    if (keys.has("s") || keys.has("arrowdown")) iy += 1;
    if (keys.has("a") || keys.has("arrowleft")) ix -= 1;
    if (keys.has("d") || keys.has("arrowright")) ix += 1;
    return { ix, iy };
  }

  function clampToDeck() {
    const { x, y, w, h, padding } = WORLD.deck;
    const minX = x + padding;
    const maxX = x + w - padding;
    const minY = y + padding;
    const maxY = y + h - padding;

    player.x = Math.max(minX, Math.min(maxX, player.x));
    player.y = Math.max(minY, Math.min(maxY, player.y));

    // Keep player out of both solid capstan drum centers.
    for (const cap of capstans) {
      const dx = player.x - cap.x;
      const dy = player.y - cap.y;
      const dist = Math.hypot(dx, dy);
      const minDist = cap.drumRadius + player.radius + 4;
      if (dist < minDist && dist > 0.001) {
        player.x = cap.x + (dx / dist) * minDist;
        player.y = cap.y + (dy / dist) * minDist;
      }
    }
  }

  function update(dt) {
    time += dt;
    const { ix, iy } = getMoveInput();

    if (player.onCapstan) {
      const cap = capstans[player.activeCapstanIndex];
      // Right/Up winds clockwise; Left/Down unwinds counter-clockwise.
      let turnInput = 0;
      if (keys.has("d") || keys.has("arrowright") || keys.has("w") || keys.has("arrowup")) {
        turnInput += 1;
      }
      if (keys.has("a") || keys.has("arrowleft") || keys.has("s") || keys.has("arrowdown")) {
        turnInput -= 1;
      }

      const targetSpeed = turnInput * cap.maxSpinSpeed;
      cap.angularVelocity += (targetSpeed - cap.angularVelocity) * Math.min(1, dt * 8);

      // Prevent winding past 100% or unwinding below 0%.
      if (cap.lineProgress >= 1 && cap.angularVelocity > 0) {
        cap.angularVelocity = 0;
      }
      if (cap.lineProgress <= 0 && cap.angularVelocity < 0) {
        cap.angularVelocity = 0;
      }

      const deltaAngle = cap.angularVelocity * dt;
      cap.angle += deltaAngle;
      if (!cap.snapped) {
        const gain = (deltaAngle / (Math.PI * 2)) * cap.windRate * 3.2;
        cap.lineProgress = Math.max(0, Math.min(1, cap.lineProgress + gain));

        // When the timed chain interconnects all stations, winding one assists the others.
        if (timedChain.active) {
          for (const other of capstans) {
            if (other !== cap && !other.snapped) {
              other.lineProgress = Math.max(0, Math.min(1, other.lineProgress + gain * 0.2));
              other.angle += deltaAngle * 0.25;
            }
          }
        }
      }

      // Tension builds faster during strong gusts when the timed chain is not locked.
      if (!cap.snapped) {
        const gustStress = cloudCurrent.gustActive && !timedChain.active ? 0.28 : -0.14;
        const windingStress = Math.abs(cap.angularVelocity) > 0.2 ? 0.1 : -0.18;
        cap.tension = Math.max(0, Math.min(1, cap.tension + (gustStress + windingStress) * dt));
        if (cap.tension >= 1) {
          cap.snapped = true;
          cap.lineProgress = Math.max(0, cap.lineProgress - 0.3);
        }
      }

      // Move player along with the grabbed bar tip.
      const tip = getBarTip(cap, player.grabbedBarIndex);
      player.x = tip.x;
      player.y = tip.y;
      player.facing = Math.atan2(cap.y - player.y, cap.x - player.x);
      player.moving = Math.abs(cap.angularVelocity) > 0.08;
      if (player.moving) {
        player.walkPhase += dt * Math.abs(cap.angularVelocity) * 6;
      }
    } else {
      for (const cap of capstans) {
        cap.angularVelocity *= Math.max(0, 1 - dt * 10);
      }

      const len = Math.hypot(ix, iy);
      if (len > 0) {
        const nx = ix / len;
        const ny = iy / len;
        player.x += nx * player.speed * dt;
        player.y += ny * player.speed * dt;
        player.facing = Math.atan2(ny, nx);
        player.moving = true;
        player.walkPhase += dt * 11;
      } else {
        player.moving = false;
      }

      // Strong wind gusts gently push the player unless anchored to a capstan.
      if (cloudCurrent.gustActive) {
        player.x += cloudCurrent.vx * 55 * dt;
        player.y += cloudCurrent.vy * 55 * dt;
      }

      // Moving storm cloud obstacles push the player away on contact.
      for (const obs of stormObstacles) {
        const dx = player.x - obs.x;
        const dy = player.y - obs.y;
        const dist = Math.hypot(dx, dy);
        const minDist = obs.radius + player.radius + 4;
        if (dist < minDist && dist > 0.001) {
          const push = (minDist - dist) + 12;
          player.x += (dx / dist) * push;
          player.y += (dy / dist) * push;
        }
      }

      clampToDeck();

      if (player.carryingBlockId) {
        const carried = blocks.find((b) => b.id === player.carryingBlockId);
        if (carried) {
          carried.x = player.x + Math.cos(player.facing) * 24;
          carried.y = player.y + Math.sin(player.facing) * 24;
        }
      }
    }

    bridge.pulse += dt * 4;
    bridge.movePhase += dt * bridge.moveSpeed;
    const bridgeY = bridge.baseY + Math.sin(bridge.movePhase) * bridge.moveRange;
    bridge.slotA.y = bridgeY;
    bridge.slotB.y = bridgeY;
    for (const block of blocks) {
      if (block.slot === "A") block.y = bridge.slotA.y;
      if (block.slot === "B") block.y = bridge.slotB.y;
    }
    barge.bobPhase += dt * 2.2;

    // Move platform vertically along its track and count down the timed chain connection.
    const prevPlatY = movingPlatform.y;
    movingPlatform.y += movingPlatform.speed * movingPlatform.dir * dt;
    if (movingPlatform.y >= movingPlatform.maxY) {
      movingPlatform.y = movingPlatform.maxY;
      movingPlatform.dir = -1;
    } else if (movingPlatform.y <= movingPlatform.minY) {
      movingPlatform.y = movingPlatform.minY;
      movingPlatform.dir = 1;
    }
    const platDeltaY = movingPlatform.y - prevPlatY;

    // Carry the player gently if standing on the moving platform.
    if (
      !player.onCapstan &&
      Math.abs(player.x - movingPlatform.x) < movingPlatform.w / 2 &&
      Math.abs(player.y - prevPlatY) < movingPlatform.h / 2
    ) {
      player.y += platDeltaY;
    }

    if (timedChain.active) {
      timedChain.remaining = Math.max(0, timedChain.remaining - dt);
      if (timedChain.remaining <= 0) {
        timedChain.active = false;
      }
    }

    // Advance changing cloud currents and trigger periodic strong wind gusts.
    cloudCurrent.timer += dt;
    if (cloudCurrent.timer >= cloudCurrent.interval) {
      cloudCurrent.timer = 0;
      cloudCurrent.index = (cloudCurrent.index + 1) % currentDirections.length;
    }
    cloudCurrent.gustTimer += dt;
    const gustCycle = cloudCurrent.gustTimer % 10;
    cloudCurrent.gustActive = gustCycle >= 6.5;
    const gustMult = cloudCurrent.gustActive ? 2.1 : 1.0;

    const targetDir = currentDirections[cloudCurrent.index];
    cloudCurrent.vx += (targetDir.vx - cloudCurrent.vx) * Math.min(1, dt * 1.8);
    cloudCurrent.vy += (targetDir.vy - cloudCurrent.vy) * Math.min(1, dt * 1.8);

    // Drift cloud streaks across the canvas in the current direction.
    for (const c of clouds) {
      c.x += cloudCurrent.vx * cloudCurrent.strength * 1.6 * gustMult * c.speed * dt;
      c.y += cloudCurrent.vy * cloudCurrent.strength * 1.6 * gustMult * c.speed * dt;
      if (c.x > WORLD.width + c.w) c.x = -c.w;
      if (c.x < -c.w) c.x = WORLD.width + c.w;
      if (c.y > WORLD.height + c.h) c.y = -c.h;
      if (c.y < -c.h) c.y = WORLD.height + c.h;
    }

    // Update unstable floating platforms (drain when stepped on, submerge briefly, then recover).
    for (const plat of unstablePlatforms) {
      if (plat.submerged) {
        plat.respawnTimer -= dt;
        if (plat.respawnTimer <= 0) {
          plat.submerged = false;
          plat.stability = 1;
        }
        continue;
      }

      const playerOnPlat =
        !player.onCapstan &&
        Math.abs(player.x - plat.x) < plat.w / 2 &&
        Math.abs(player.y - plat.y) < plat.h / 2;

      if (playerOnPlat) {
        plat.stability = Math.max(0, plat.stability - dt * 0.48);
        if (plat.stability <= 0) {
          plat.submerged = true;
          plat.respawnTimer = 2.8;
          // Nudge player gently off the sinking platform toward the center deck.
          player.x += player.x < WORLD.width / 2 ? -22 : 22;
        }
      } else {
        plat.stability = Math.min(1, plat.stability + dt * 0.35);
      }
    }

    // Bounce moving storm cloud obstacles within the deck bounds.
    for (const obs of stormObstacles) {
      obs.x += obs.vx * dt;
      obs.y += obs.vy * dt;
      const minX = WORLD.deck.x + 65;
      const maxX = WORLD.deck.x + WORLD.deck.w - 65;
      const minY = WORLD.deck.y + 50;
      const maxY = WORLD.deck.y + WORLD.deck.h - 50;
      if (obs.x < minX || obs.x > maxX) obs.vx *= -1;
      if (obs.y < minY || obs.y > maxY) obs.vy *= -1;
      obs.x = Math.max(minX, Math.min(maxX, obs.x));
      obs.y = Math.max(minY, Math.min(maxY, obs.y));
    }

    // Smoothly haul the heavy barge based on the combined progress of all 3 capstan lines,
    // while cloud currents apply gentle horizontal drag and vertical drift.
    const avgProgress =
      (capstans[0].lineProgress + capstans[1].lineProgress + capstans[2].lineProgress) / 3;
    const bridgeStability = (bridge.state === "formed" ? 0.35 : 1.0) * (timedChain.active ? 0.5 : 1.0);
    const driftX = cloudCurrent.vx * 18 * bridgeStability;
    const targetBargeX =
      barge.startX + (barge.destX - barge.startX) * avgProgress + (barge.delivered ? 0 : driftX);
    const haulResponsiveness = (bridge.state === "formed" ? 2.4 : 1.3) + (timedChain.active ? 1.1 : 0);
    barge.x += (targetBargeX - barge.x) * Math.min(1, dt * haulResponsiveness);

    if (!barge.delivered) {
      const targetBargeY = 290 + cloudCurrent.vy * 42 * bridgeStability;
      barge.y += (targetBargeY - barge.y) * Math.min(1, dt * 1.2);
      barge.y = Math.max(120, Math.min(WORLD.height - 120, barge.y));
    }

    // Update storm rain streaks and periodic lightning flashes.
    for (const drop of rainDrops) {
      drop.x += cloudCurrent.vx * 180 * dt;
      drop.y += drop.speed * dt;
      if (drop.y > WORLD.height + 20) {
        drop.y = -20;
        drop.x = Math.random() * WORLD.width;
      }
      if (drop.x > WORLD.width + 20) drop.x = -20;
      if (drop.x < -20) drop.x = WORLD.width + 20;
    }
    lightningTimer -= dt;
    if (lightningTimer <= 0) {
      lightningAlpha = 0.42;
      lightningTimer = 4.5 + Math.random() * 4.5;
    }
    lightningAlpha = Math.max(0, lightningAlpha - dt * 1.4);

    // Glide the sky-whale along the upper cloud dock and loop back around.
    skyWhale.phase += dt * 2.2;
    skyWhale.x += skyWhale.speed * dt;
    if (skyWhale.x > WORLD.width + 200) {
      skyWhale.x = -200;
      skyWhale.y = skyWhale.y < 290 ? WORLD.height - 62 : 68;
    }

    if (!barge.delivered && avgProgress >= 0.96 && Math.abs(barge.x - barge.destX) < 18) {
      if (barge.number < barge.total) {
        // Queue next barge in the convoy!
        barge.number += 1;
        barge.x = barge.startX;
        barge.y = 290;
        capstans[0].lineProgress = 0;
        capstans[1].lineProgress = 0;
        capstans[0].tension = 0;
        capstans[1].tension = 0;
        capstans[0].snapped = false;
        capstans[1].snapped = false;
      } else {
        barge.delivered = true;
      }
    }

    updateHud();
  }

  function setStep(el, done, label) {
    el.classList.toggle("done", done);
    el.textContent = `${done ? "✓" : "○"} ${label}`;
  }

  function updateHud() {
    const pctA = Math.round(capstans[0].lineProgress * 100);
    const pctB = Math.round(capstans[1].lineProgress * 100);
    const pctC = Math.round(capstans[2].lineProgress * 100);
    const avgPct = Math.round((pctA + pctB + pctC) / 3);
    linePill.innerHTML = `Lines: <strong>${pctA}% / ${pctB}% / ${pctC}%</strong>`;

    if (bridge.state === "formed") {
      bridgePill.innerHTML = `Bridge: <strong>Formed</strong>`;
    } else if (bridge.state === "repelled") {
      bridgePill.innerHTML = `Bridge: <strong>Repelled!</strong>`;
    } else {
      bridgePill.innerHTML = `Bridge: <strong>Inactive</strong>`;
    }

    const dir = currentDirections[cloudCurrent.index];
    currentPill.innerHTML = cloudCurrent.gustActive
      ? `Current: <strong style="color:#ff9f7a">${dir.arrow} ${dir.name} (GUST!)</strong>`
      : `Current: <strong>${dir.arrow} ${dir.name}</strong>`;

    if (timedChain.active) {
      chainPill.innerHTML = `Chain: <strong style="color:#ffd480">${timedChain.remaining.toFixed(1)}s</strong>`;
    } else {
      chainPill.innerHTML = `Chain: <strong>Open</strong>`;
    }

    const allWound = capstans.every((c) => c.lineProgress >= 0.95);
    const bridgeDone = bridge.state === "formed";
    const chainDone = chainEverConnected;
    const bargeDone = barge.delivered;

    setStep(stepBridgeEl, bridgeDone, "Pair + / − bridge");
    setStep(stepChainEl, chainDone, "Connect timed chain");
    setStep(stepCapstansEl, allWound, "Wind all 3 capstans");
    setStep(stepBargeEl, bargeDone, "Deliver barge");

    if (!puzzleComplete && bridgeDone && chainDone && allWound && bargeDone) {
      puzzleComplete = true;
      victoryOverlay.hidden = false;
    }

    const isRoyal = barge.number === barge.total;
    if (barge.delivered) {
      bargePill.innerHTML = `Barges: <strong style="color:#7ef7cf">Royal Barge Delivered!</strong>`;
    } else if (isRoyal) {
      bargePill.innerHTML = `Royal Barge: <strong style="color:#f0b44c">${avgPct > 5 ? `Hauling (${avgPct}%)` : "Waiting"}</strong>`;
    } else if (avgPct > 5) {
      bargePill.innerHTML = `Barge ${barge.number}/${barge.total}: <strong>Hauling (${avgPct}%)</strong>`;
    } else {
      bargePill.innerHTML = `Barge ${barge.number}/${barge.total}: <strong>Waiting</strong>`;
    }

    const nearBlock = !player.carryingBlockId && getNearestBlock();

    if (player.onCapstan) {
      modePill.innerHTML = `Mode: <strong>Capstan Engaged</strong>`;
      promptEl.hidden = false;
      promptEl.innerHTML = `Press <kbd>E</kbd> to release &middot; <kbd>A</kbd>/<kbd>D</kbd> to turn`;
    } else if (player.carryingBlockId) {
      const slot = getNearestSlot(
        player.x + Math.cos(player.facing) * 28,
        player.y + Math.sin(player.facing) * 28,
        54
      );
      modePill.innerHTML = `Mode: <strong>Carrying Block</strong>`;
      promptEl.hidden = false;
      promptEl.innerHTML = slot && !slot.blockId
        ? `Press <kbd>F</kbd> to place block in bridge slot`
        : `Press <kbd>F</kbd> to drop block`;
    } else if (nearBlock) {
      modePill.innerHTML = `Mode: <strong>Free Move</strong>`;
      promptEl.hidden = false;
      promptEl.innerHTML = `Press <kbd>F</kbd> to pick up <strong style="color:${nearBlock.polarity === "+" ? "#ff7b6b" : "#6bc8ff"}">${nearBlock.polarity}</strong> block`;
    } else if (isNearCapstan()) {
      modePill.innerHTML = `Mode: <strong>Free Move</strong>`;
      promptEl.hidden = false;
      promptEl.innerHTML = `Press <kbd>E</kbd> to grab capstan`;
    } else if (isNearMovingPlatform()) {
      modePill.innerHTML = `Mode: <strong>Free Move</strong>`;
      promptEl.hidden = false;
      promptEl.innerHTML = timedChain.active
        ? `Press <kbd>C</kbd> to release timed chain (${timedChain.remaining.toFixed(1)}s)`
        : `Press <kbd>C</kbd> to connect timed chain`;
    } else {
      modePill.innerHTML = `Mode: <strong>Free Move</strong>`;
      promptEl.hidden = true;
    }
  }

  function drawWater() {
    const grad = ctx.createLinearGradient(0, 0, 0, WORLD.height);
    grad.addColorStop(0, "#0f4260");
    grad.addColorStop(0.5, "#0d3954");
    grad.addColorStop(1, "#0a2c42");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);

    ctx.strokeStyle = "rgba(173, 224, 245, 0.12)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const y = (i * 46 + time * 10) % (WORLD.height + 40) - 20;
      ctx.beginPath();
      for (let x = 0; x <= WORLD.width; x += 60) {
        const wave = Math.sin(x * 0.02 + time * 1.4 + i) * 5;
        if (x === 0) ctx.moveTo(x, y + wave);
        else ctx.lineTo(x, y + wave);
      }
      ctx.stroke();
    }
  }

  function drawShipDeck() {
    const { x, y, w, h } = WORLD.deck;

    // Hull shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    roundRect(ctx, x - 12, y - 10 + 10, w + 24, h + 20, 48);
    ctx.fill();

    // Outer hull rim / gunwale
    ctx.fillStyle = "#4d311b";
    roundRect(ctx, x - 14, y - 14, w + 28, h + 28, 46);
    ctx.fill();

    // Main deck wood base
    ctx.fillStyle = "#8a5c34";
    roundRect(ctx, x, y, w, h, 34);
    ctx.fill();

    // Wood planks clipped inside deck
    ctx.save();
    roundRect(ctx, x, y, w, h, 34);
    ctx.clip();

    const plankHeight = 26;
    for (let py = y; py < y + h; py += plankHeight) {
      const rowIndex = Math.floor((py - y) / plankHeight);
      ctx.fillStyle = rowIndex % 2 === 0 ? "rgba(255, 225, 190, 0.05)" : "rgba(0, 0, 0, 0.07)";
      ctx.fillRect(x, py, w, plankHeight);

      ctx.strokeStyle = "rgba(54, 31, 14, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, py);
      ctx.lineTo(x + w, py);
      ctx.stroke();
    }
    ctx.restore();

    // Inner deck border
    ctx.strokeStyle = "#3a2210";
    ctx.lineWidth = 3;
    roundRect(ctx, x, y, w, h, 34);
    ctx.stroke();
  }

  function drawHarpoonLine() {
    const bob = Math.sin(barge.bobPhase) * 3;
    ctx.save();
    for (let i = 0; i < capstans.length; i++) {
      const cap = capstans[i];
      const cleat = deckAnchors[i];
      const taut = !cap.snapped && cap.lineProgress > 0.05;
      const attachX = barge.x - barge.w / 2 + 4;
      const attachY = barge.y + cap.anchorOffsetY + bob;

      if (cap.snapped) {
        ctx.strokeStyle = "#ff6b6b";
        ctx.setLineDash([6, 6]);
      } else if (cap.tension > 0.65) {
        ctx.strokeStyle = "#ffae6b";
        ctx.setLineDash([]);
      } else {
        ctx.strokeStyle = taut ? "#e6d2a2" : "#b89f6d";
        ctx.setLineDash([]);
      }
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(cap.x + cap.drumRadius - 2, cap.y);
      ctx.lineTo(cleat.x, cleat.y);
      if (taut) {
        ctx.lineTo(attachX, attachY);
      } else {
        ctx.quadraticCurveTo((cleat.x + attachX) / 2, cleat.y + (cap.snapped ? 32 : 16), attachX, attachY);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Deck anchor cleat
      ctx.fillStyle = "#3a454d";
      ctx.strokeStyle = "#1d2429";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cleat.x, cleat.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBargeAndDestination() {
    const bob = Math.sin(barge.bobPhase) * 3;

    // Destination berth marker
    ctx.save();
    ctx.strokeStyle = barge.delivered ? "#7ef7cf" : "rgba(240, 180, 76, 0.7)";
    ctx.fillStyle = barge.delivered
      ? "rgba(126, 247, 207, 0.14)"
      : "rgba(240, 180, 76, 0.08)";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 6]);
    roundRect(ctx, barge.destX - barge.w / 2 - 6, barge.y - barge.h / 2 - 6, barge.w + 12, barge.h + 12, 12);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = barge.delivered ? "#7ef7cf" : "#f0b44c";
    ctx.font = "700 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(barge.delivered ? "SAFE BERTH" : "DESTINATION", barge.destX, barge.y - barge.h / 2 - 14);
    ctx.restore();

    // Heavy barge hull (final barge is the larger, gilded Royal Barge)
    const isRoyal = barge.number === barge.total;
    const drawW = isRoyal ? barge.w + 18 : barge.w;
    const drawH = isRoyal ? barge.h + 26 : barge.h;
    ctx.save();
    ctx.translate(barge.x, barge.y + bob);

    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    roundRect(ctx, -drawW / 2 + 4, -drawH / 2 + 8, drawW, drawH, 12);
    ctx.fill();

    ctx.fillStyle = isRoyal ? "#6b232b" : "#5c4028";
    roundRect(ctx, -drawW / 2, -drawH / 2, drawW, drawH, 10);
    ctx.fill();
    ctx.strokeStyle = isRoyal ? "#f0b44c" : "#2b1c10";
    ctx.lineWidth = isRoyal ? 3.5 : 3;
    ctx.stroke();

    // Cargo crates or Royal Pavilion canopy
    if (isRoyal) {
      ctx.fillStyle = "#9c2f3a";
      roundRect(ctx, -28, -44, 56, 88, 6);
      ctx.fill();
      ctx.strokeStyle = "#ffd480";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = "#f0b44c";
      ctx.font = "700 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("ROYAL", 0, 4);
    } else {
      ctx.fillStyle = "#7f5b3a";
      roundRect(ctx, -24, -38, 48, 30, 4);
      ctx.fill();
      ctx.stroke();
      roundRect(ctx, -24, 6, 48, 30, 4);
      ctx.fill();
      ctx.stroke();
    }

    // Three bow mooring rings (north, center & south anchor points)
    ctx.fillStyle = "#c9d6df";
    for (const offsetY of [-40, 0, 40]) {
      ctx.beginPath();
      ctx.arc(-barge.w / 2 + 4, offsetY, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawCapstan() {
    const nearestIndex = getNearestCapstanIndex();

    for (let c = 0; c < capstans.length; c++) {
      const cap = capstans[c];
      const isEngaged = player.onCapstan && player.activeCapstanIndex === c;
      const isNear = !player.onCapstan && nearestIndex === c;

      // Subtle interaction ring when player is close or engaged
      if (isEngaged || isNear) {
        ctx.save();
        ctx.strokeStyle = isEngaged
          ? "rgba(240, 180, 76, 0.7)"
          : "rgba(240, 180, 76, 0.35)";
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.arc(cap.x, cap.y, cap.barLength + 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Wooden base plate
      ctx.fillStyle = "#56361d";
      ctx.beginPath();
      ctx.arc(cap.x, cap.y, cap.drumRadius + 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#2f1b0d";
      ctx.lineWidth = 3;
      ctx.stroke();

      // Capstan bars (spokes)
      for (let i = 0; i < cap.barCount; i++) {
        const tip = getBarTip(cap, i);
        const isGrabbed = isEngaged && player.grabbedBarIndex === i;

        ctx.strokeStyle = isGrabbed ? "#f0b44c" : "#b8824c";
        ctx.lineWidth = 9;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cap.x, cap.y);
        ctx.lineTo(tip.x, tip.y);
        ctx.stroke();

        ctx.strokeStyle = "#3c2412";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Bar handle knob
        ctx.fillStyle = isGrabbed ? "#ffd480" : "#7c4e29";
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Drum & rope coils
      ctx.fillStyle = "#6e4728";
      ctx.beginPath();
      ctx.arc(cap.x, cap.y, cap.drumRadius, 0, Math.PI * 2);
      ctx.fill();

      const coilRings = Math.round(cap.lineProgress * 4);
      ctx.strokeStyle = "#d9c292";
      ctx.lineWidth = 2.5;
      for (let r = 0; r < coilRings; r++) {
        ctx.beginPath();
        ctx.arc(cap.x, cap.y, cap.drumRadius - 3 - r * 3.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Capstan iron cap
      ctx.fillStyle = "#3a454d";
      ctx.beginPath();
      ctx.arc(cap.x, cap.y, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#1d2429";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function drawPlayer() {
    const bob = player.moving ? Math.sin(player.walkPhase) * 2.2 : 0;

    ctx.save();
    ctx.translate(player.x, player.y + bob);
    ctx.rotate(player.facing);

    // Shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
    ctx.beginPath();
    ctx.ellipse(-2, 5, player.radius + 1, player.radius - 2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Coat / shoulders
    ctx.fillStyle = "#2c6b8e";
    ctx.beginPath();
    ctx.ellipse(-2, 0, player.radius, player.radius + 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#143447";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Hands reaching forward (stronger visual when on capstan)
    ctx.fillStyle = "#f2c9a0";
    ctx.beginPath();
    ctx.arc(player.radius - 2, -8, 4.5, 0, Math.PI * 2);
    ctx.arc(player.radius - 2, 8, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Head / sailor hat
    ctx.fillStyle = "#f2c9a0";
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#1e2e38";
    ctx.beginPath();
    ctx.arc(-1, 0, 8.5, Math.PI * 0.55, Math.PI * 1.45);
    ctx.fill();

    ctx.restore();
  }

  function roundRect(context, x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.lineTo(x + w - r, y);
    context.quadraticCurveTo(x + w, y, x + w, y + r);
    context.lineTo(x + w, y + h - r);
    context.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    context.lineTo(x + r, y + h);
    context.quadraticCurveTo(x, y + h, x, y + h - r);
    context.lineTo(x, y + r);
    context.quadraticCurveTo(x, y, x + r, y);
    context.closePath();
  }

  function drawBridgeZone() {
    const a = bridge.slotA;
    const b = bridge.slotB;
    const midX = (a.x + b.x) / 2;
    const midY = a.y;

    // Channel gap between the two polarity slots
    ctx.save();
    ctx.fillStyle = "rgba(8, 34, 52, 0.85)";
    roundRect(ctx, midX - 28, midY - 46, 56, 92, 10);
    ctx.fill();
    ctx.strokeStyle = "#2b4f69";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Formed magnetic bridge or repulsion arc
    if (bridge.state === "formed") {
      const glow = 0.7 + Math.sin(bridge.pulse) * 0.25;
      ctx.fillStyle = `rgba(110, 235, 195, ${glow * 0.55})`;
      roundRect(ctx, a.x, midY - 22, b.x - a.x, 44, 8);
      ctx.fill();

      ctx.strokeStyle = "#7ef7cf";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(a.x, midY - 12);
      ctx.lineTo(b.x, midY - 12);
      ctx.moveTo(a.x, midY + 12);
      ctx.lineTo(b.x, midY + 12);
      ctx.stroke();
    } else if (bridge.state === "repelled") {
      const jitter = Math.sin(bridge.pulse * 8) * 3;
      ctx.strokeStyle = "#ff6b6b";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(midX - 18, midY - 18 + jitter);
      ctx.lineTo(midX, midY + 4 - jitter);
      ctx.lineTo(midX + 18, midY - 14 + jitter);
      ctx.stroke();
    }

    // Draw the two anchor slots
    for (const slot of [a, b]) {
      ctx.fillStyle = slot.blockId ? "rgba(240, 180, 76, 0.22)" : "rgba(18, 42, 58, 0.55)";
      ctx.strokeStyle = slot.blockId ? "#f0b44c" : "rgba(240, 180, 76, 0.5)";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(slot.x, slot.y, slot.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.fillStyle = "rgba(233, 241, 245, 0.8)";
    ctx.font = "600 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      bridge.state === "formed" ? "BRIDGE ACTIVE" : bridge.state === "repelled" ? "SAME POLARITY" : "PAIR + AND -",
      midX,
      midY + 62
    );
    ctx.restore();
  }

  function drawPolarityBlocks() {
    for (const block of blocks) {
      const isPos = block.polarity === "+";
      const half = block.size / 2;
      const shake =
        block.slot && bridge.state === "repelled" ? Math.sin(bridge.pulse * 12) * 2.5 : 0;

      ctx.save();
      ctx.translate(block.x + shake, block.y);

      // Shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
      roundRect(ctx, -half + 2, -half + 4, block.size, block.size, 7);
      ctx.fill();

      // Block body
      ctx.fillStyle = isPos ? "#d64f45" : "#2f89c5";
      roundRect(ctx, -half, -half, block.size, block.size, 7);
      ctx.fill();
      ctx.strokeStyle = isPos ? "#ffb3ab" : "#a8e0ff";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Polarity symbol
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 22px ui-monospace, SFMono-Regular, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(block.polarity, 0, 1);

      ctx.restore();
    }
  }

  function drawClouds() {
    ctx.save();
    for (const c of clouds) {
      ctx.fillStyle = cloudCurrent.gustActive
        ? "rgba(255, 232, 210, 0.16)"
        : "rgba(215, 240, 255, 0.1)";
      roundRect(ctx, c.x, c.y, c.w, c.h, c.h / 2);
      ctx.fill();
    }

    // Moving dark storm cloud obstacles
    for (const obs of stormObstacles) {
      ctx.fillStyle = "rgba(24, 36, 48, 0.72)";
      ctx.beginPath();
      ctx.arc(obs.x, obs.y, obs.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(155, 195, 225, 0.55)";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "rgba(180, 215, 240, 0.35)";
      ctx.beginPath();
      ctx.arc(obs.x - 8, obs.y - 6, obs.radius * 0.42, 0, Math.PI * 2);
      ctx.arc(obs.x + 8, obs.y - 2, obs.radius * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // Angled storm rain streaks
    ctx.strokeStyle = "rgba(190, 225, 245, 0.28)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const drop of rainDrops) {
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x + cloudCurrent.vx * 8, drop.y + drop.len);
    }
    ctx.stroke();

    // Brief lightning flash overlay
    if (lightningAlpha > 0.01) {
      ctx.fillStyle = `rgba(220, 240, 255, ${lightningAlpha})`;
      ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    }
    ctx.restore();
  }

  function drawMovingPlatformAndChain() {
    const p = movingPlatform;

    // Track rail
    ctx.save();
    ctx.strokeStyle = "rgba(233, 241, 245, 0.25)";
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(p.x, p.minY - 24);
    ctx.lineTo(p.x, p.maxY + 24);
    ctx.stroke();
    ctx.setLineDash([]);

    // Active timed chain line from platform to north capstan
    if (timedChain.active) {
      ctx.strokeStyle = "#ffd480";
      ctx.lineWidth = 3.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(p.x + p.w / 2, p.y);
      ctx.lineTo(capstans[0].x, capstans[0].y);
      ctx.lineTo(capstans[1].x, capstans[1].y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Platform deck
    ctx.fillStyle = timedChain.active ? "#5e482b" : "#4b3822";
    roundRect(ctx, p.x - p.w / 2, p.y - p.h / 2, p.w, p.h, 8);
    ctx.fill();
    ctx.strokeStyle = timedChain.active ? "#ffd480" : "#8c6943";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Terminal ring
    ctx.fillStyle = timedChain.active ? "#ffd480" : "#9bb3c4";
    ctx.beginPath();
    ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#1d2429";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Countdown bar under the terminal when active
    if (timedChain.active) {
      const ratio = timedChain.remaining / timedChain.duration;
      ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
      ctx.fillRect(p.x - 20, p.y + 16, 40, 6);
      ctx.fillStyle = "#ffd480";
      ctx.fillRect(p.x - 20, p.y + 16, 40 * ratio, 6);
    }

    ctx.restore();
  }

  function drawUnstablePlatforms() {
    ctx.save();
    for (const plat of unstablePlatforms) {
      const bob = Math.sin(time * 2.5 + plat.bobOffset) * 2.5;
      const shake =
        !plat.submerged && plat.stability < 0.85
          ? Math.sin(time * 38) * (1 - plat.stability) * 4
          : 0;

      ctx.save();
      ctx.translate(plat.x + shake, plat.y + bob);

      if (plat.submerged) {
        ctx.strokeStyle = "rgba(173, 224, 245, 0.35)";
        ctx.fillStyle = "rgba(12, 42, 62, 0.35)";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        roundRect(ctx, -plat.w / 2, -plat.h / 2, plat.w, plat.h, 8);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        const warn = plat.stability < 0.5;
        ctx.fillStyle = warn ? "#8a4236" : "#6c5234";
        roundRect(ctx, -plat.w / 2, -plat.h / 2, plat.w, plat.h, 8);
        ctx.fill();
        ctx.strokeStyle = warn ? "#ff9b85" : "#d6b485";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Stability bar at the bottom of the platform
        ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
        ctx.fillRect(-plat.w / 2 + 8, plat.h / 2 - 10, plat.w - 16, 4);
        ctx.fillStyle = warn ? "#ff7b6b" : "#7ef7cf";
        ctx.fillRect(
          -plat.w / 2 + 8,
          plat.h / 2 - 10,
          (plat.w - 16) * plat.stability,
          4
        );
      }

      ctx.restore();
    }
    ctx.restore();
  }

  function drawSkyWhale() {
    const wy = skyWhale.y + Math.sin(skyWhale.phase) * 8;
    ctx.save();
    ctx.translate(skyWhale.x, wy);

    // Soft wake aura
    ctx.fillStyle = "rgba(126, 247, 207, 0.08)";
    ctx.beginPath();
    ctx.ellipse(-20, 0, 110, 34, 0, 0, Math.PI * 2);
    ctx.fill();

    // Whale body silhouette
    ctx.fillStyle = "rgba(38, 66, 92, 0.72)";
    ctx.strokeStyle = "rgba(155, 215, 240, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 68, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tail fluke
    const tailWag = Math.sin(skyWhale.phase * 1.5) * 6;
    ctx.beginPath();
    ctx.moveTo(-64, 0);
    ctx.lineTo(-96, -16 + tailWag);
    ctx.lineTo(-88, 0 + tailWag * 0.5);
    ctx.lineTo(-96, 16 + tailWag);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing eye
    ctx.fillStyle = "#7ef7cf";
    ctx.beginPath();
    ctx.arc(46, -5, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function render() {
    drawWater();
    drawSkyWhale();
    drawShipDeck();
    drawUnstablePlatforms();
    drawMovingPlatformAndChain();
    drawBridgeZone();
    drawHarpoonLine();
    drawBargeAndDestination();
    drawCapstan();
    drawPolarityBlocks();
    drawPlayer();
    drawClouds();
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  updateHud();
  requestAnimationFrame(loop);
})();
