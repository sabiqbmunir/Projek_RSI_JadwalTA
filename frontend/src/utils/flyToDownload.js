/**
 * Helper animasi siluet file melayang dari tombol "Unduh" menuju
 * posisi ikon unduhan browser di tepi kanan atas layar.
 */

let animationSeq = 0;

function createFileSilhouetteSvg(uid) {
  const gradId = `flyFileGrad-${uid}`;
  return `
    <svg width="46" height="56" viewBox="0 0 46 56" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="${gradId}" x1="4" y1="2" x2="42" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.94" />
          <stop offset="100%" stop-color="#0284c7" stop-opacity="0.9" />
        </linearGradient>
      </defs>
      <path
        d="M9 3H30L42 15V49C42 51.7614 39.7614 54 37 54H9C6.23858 54 4 51.7614 4 49V8C4 5.23858 6.23858 3 9 3Z"
        fill="url(#${gradId})"
        stroke="#ffffff"
        stroke-opacity="0.8"
        stroke-width="1.5"
      />
      <path
        d="M30 3V12C30 13.6569 31.3431 15 33 15H42L30 3Z"
        fill="#e0f2fe"
        fill-opacity="0.9"
      />
      <rect x="11" y="22" width="18" height="3" rx="1.5" fill="#ffffff" fill-opacity="0.88" />
      <rect x="11" y="29" width="24" height="3" rx="1.5" fill="#ffffff" fill-opacity="0.72" />
      <rect x="11" y="36" width="15" height="3" rx="1.5" fill="#ffffff" fill-opacity="0.6" />
      <circle cx="33" cy="43" r="6.5" fill="#ffffff" fill-opacity="0.96" />
      <path
        d="M33 39.8V45.5M33 45.5L30.7 43.2M33 45.5L35.3 43.2"
        stroke="#0284c7"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  `;
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function spawnOriginPulse(x, y) {
  const pulse = document.createElement("div");
  Object.assign(pulse.style, {
    position: "fixed",
    left: `${x}px`,
    top: `${y}px`,
    width: "28px",
    height: "28px",
    borderRadius: "9999px",
    border: "2px solid rgba(14, 165, 233, 0.7)",
    background: "rgba(56, 189, 248, 0.16)",
    transform: "translate(-50%, -50%) scale(0.6)",
    pointerEvents: "none",
    zIndex: "9998",
  });
  document.body.appendChild(pulse);

  const anim = pulse.animate(
    [
      { transform: "translate(-50%, -50%) scale(0.6)", opacity: 0.9 },
      { transform: "translate(-50%, -50%) scale(2.1)", opacity: 0 },
    ],
    { duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" }
  );
  anim.onfinish = () => pulse.remove();
}

function spawnArrivalBeacon(x) {
  const beacon = document.createElement("div");
  Object.assign(beacon.style, {
    position: "fixed",
    left: `${x}px`,
    top: "6px",
    width: "26px",
    height: "26px",
    borderRadius: "9999px",
    background: "radial-gradient(circle, rgba(14,165,233,0.45) 0%, rgba(14,165,233,0) 72%)",
    boxShadow: "0 0 14px rgba(14, 165, 233, 0.45)",
    transform: "translate(-50%, -50%) scale(0.5)",
    pointerEvents: "none",
    zIndex: "9998",
  });
  document.body.appendChild(beacon);

  const anim = beacon.animate(
    [
      { transform: "translate(-50%, -50%) scale(0.5)", opacity: 0 },
      { transform: "translate(-50%, -50%) scale(1.35)", opacity: 1, offset: 0.4 },
      { transform: "translate(-50%, -50%) scale(2)", opacity: 0 },
    ],
    { duration: 460, easing: "ease-out", fill: "forwards" }
  );
  anim.onfinish = () => beacon.remove();
}

/**
 * Menjalankan animasi siluet file terbang dari DOMRect asal menuju area ikon unduhan browser.
 */
export function launchFileFlyFromRect(originRect) {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
  if (!originRect) return;

  const startX = originRect.left + originRect.width / 2;
  const startY = originRect.top + originRect.height / 2;
  // Target diarahkan ke tepi kanan-atas viewport (posisi ikon download toolbar Chrome/Edge)
  const endX = Math.max(window.innerWidth - 115, Math.min(window.innerWidth - 48, window.innerWidth * 0.85));
  const endY = -14;

  // Titik kontrol kurva Bezier kuadratik agar lintasan melengkung natural ke kiri-atas lalu ke kanan-atas
  const ctrlX = Math.min(startX, endX) - 75;
  const ctrlY = startY - (startY - endY) * 0.35;

  animationSeq += 1;
  const uid = animationSeq;

  spawnOriginPulse(startX, startY);

  const flyer = document.createElement("div");
  flyer.innerHTML = createFileSilhouetteSvg(uid);
  Object.assign(flyer.style, {
    position: "fixed",
    left: "0px",
    top: "0px",
    width: "46px",
    height: "56px",
    pointerEvents: "none",
    zIndex: "9999",
    willChange: "transform, opacity",
    filter: "drop-shadow(0 12px 20px rgba(2, 132, 199, 0.35))",
    transformOrigin: "center center",
    opacity: "0",
  });
  document.body.appendChild(flyer);

  const duration = 700;
  const startTime = performance.now();
  let beaconTriggered = false;

  const tick = (now) => {
    const raw = Math.min(1, (now - startTime) / duration);
    const t = easeInOutCubic(raw);
    const inv = 1 - t;

    const x = inv * inv * startX + 2 * inv * t * ctrlX + t * t * endX;
    const y = inv * inv * startY + 2 * inv * t * ctrlY + t * t * endY;

    // Skala membesar sesaat ketika lepas dari tombol, lalu mengecil saat masuk ke ikon download
    let scale = 1;
    if (raw < 0.18) {
      scale = 0.55 + (raw / 0.18) * 0.55;
    } else {
      scale = 1.1 - ((raw - 0.18) / 0.82) * 0.78;
    }

    const rotate = -10 + t * 22;

    let opacity = 1;
    if (raw < 0.12) {
      opacity = raw / 0.12;
    } else if (raw > 0.8) {
      opacity = Math.max(0, 1 - (raw - 0.8) / 0.2);
    }

    flyer.style.transform = `translate3d(${x - 23}px, ${y - 28}px, 0) scale(${scale}) rotate(${rotate}deg)`;
    flyer.style.opacity = String(opacity);

    if (!beaconTriggered && raw >= 0.78) {
      beaconTriggered = true;
      spawnArrivalBeacon(endX);
    }

    if (raw < 1) {
      requestAnimationFrame(tick);
    } else {
      flyer.remove();
    }
  };

  requestAnimationFrame(tick);
}

/**
 * Helper praktis untuk langsung memicu animasi dari elemen DOM tombol/link yang diklik.
 */
export function launchFileFlyFromElement(element) {
  if (!element || typeof element.getBoundingClientRect !== "function") return;
  launchFileFlyFromRect(element.getBoundingClientRect());
}
