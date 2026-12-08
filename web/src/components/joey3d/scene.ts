// 3D Joey, built at runtime from the same Avatar Lab character file the 2D Joey uses (joey.avatar.json):
// every body part is a rounded primitive (capsule, cylinder, cube, sphere) at its position, so the 3D
// figure matches the 2D one from every side. Loaded lazily (three.js is only fetched when this module is
// imported) and only when WebGL is available and the reader has not asked for reduced motion.

import {
  AmbientLight,
  BackSide,
  CanvasTexture,
  CapsuleGeometry,
  Clock,
  Color,
  DataTexture,
  DirectionalLight,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  NearestFilter,
  PerspectiveCamera,
  PlaneGeometry,
  RedFormat,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
  type BufferGeometry,
  type Material,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export type JoeyMood = "idle" | "thinking" | "happy" | "curious" | "celebrate" | "sleeping" | "waking";

type Surface = { type: string; width: number; height: number; depth: number; roundness?: number };
export type AvatarFile = {
  body: { primary: Surface; nodes: { color: string; surface: Surface; position: number[]; rotation?: number[] }[] };
  colors: { body: string; eyes: string };
  style?: { outline?: { enabled?: boolean; color?: string; width?: number } };
  face?: { eyes?: { width?: number; height?: number; gap?: number; shiftY?: number } };
};

export type JoeyHandle = {
  setMood: (m: JoeyMood) => void;
  dispose: () => void;
};

const DEG = Math.PI / 180;

/** A rounded cylinder: a lathe of a rectangle with rounded corners. */
function roundedCylinder(w: number, h: number, roundness: number): BufferGeometry {
  const R = w / 2;
  const H = h / 2;
  const c = Math.max(0.5, Math.min(R, H) * 0.95 * roundness);
  const pts: Vector2[] = [new Vector2(0, -H)];
  const arc = (cx: number, cy: number, from: number, to: number) => {
    for (let i = 0; i <= 8; i++) {
      const a = from + ((to - from) * i) / 8;
      pts.push(new Vector2(cx + Math.cos(a) * c, cy + Math.sin(a) * c));
    }
  };
  arc(R - c, -H + c, -Math.PI / 2, 0);
  arc(R - c, H - c, 0, Math.PI / 2);
  pts.push(new Vector2(0, H));
  return new LatheGeometry(pts, 48);
}

/** Geometry for one Avatar Lab surface, centred on the origin, in Avatar Lab units. */
function surfaceGeometry(s: Surface): BufferGeometry {
  const r = s.roundness ?? 1;
  switch (s.type) {
    case "capsule": {
      const g = new CapsuleGeometry(s.width / 2, Math.max(0, s.height - s.width), 12, 40);
      return g.scale(1, 1, s.depth / s.width);
    }
    case "cylinder":
      return roundedCylinder(s.width, s.height, r).scale(1, 1, s.depth / s.width);
    case "cube":
      return new RoundedBoxGeometry(s.width, s.height, s.depth, 4, (Math.min(s.width, s.height, s.depth) / 2) * 0.95 * r);
    default:
      return new SphereGeometry(1, 36, 24).scale(s.width / 2, s.height / 2, s.depth / 2);
  }
}

/** A three-step ramp: the flat, friendly shading of the 2D Joey, with a little depth. */
function toonRamp(): DataTexture {
  const t = new DataTexture(new Uint8Array([90, 190, 255]), 3, 1, RedFormat);
  t.minFilter = t.magFilter = NearestFilter;
  t.needsUpdate = true;
  return t;
}

/** A soft round shadow under the feet, drawn once on a small canvas. */
function shadowTexture(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grd.addColorStop(0, "rgba(20,26,46,0.32)");
  grd.addColorStop(1, "rgba(20,26,46,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

export function mountJoey(canvas: HTMLCanvasElement, avatar: AvatarFile, onReady?: () => void): JoeyHandle {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new Scene();
  const camera = new PerspectiveCamera(26, 1, 10, 5000);
  camera.position.set(0, 70, 860);
  camera.lookAt(0, 10, 0);

  // Toon shading gives colour * (ambient + key * ramp) / PI: keep the lit side near 1 so the brand colours stay true.
  scene.add(new AmbientLight(0xffffff, 1.9));
  const key = new DirectionalLight(0xffffff, 1.3);
  key.position.set(-300, 420, 520);
  scene.add(key);
  const rim = new DirectionalLight(0xffffff, 0.3);
  rim.position.set(380, 120, -300);
  scene.add(rim);

  const ramp = toonRamp();
  const disposables: (BufferGeometry | Material | { dispose: () => void })[] = [ramp];
  const toon = (hex: string) => {
    const m = new MeshToonMaterial({ color: new Color(hex), gradientMap: ramp });
    disposables.push(m);
    return m;
  };
  const geo = <T extends BufferGeometry>(g: T) => (disposables.push(g), g);

  // Avatar Lab's y axis points down; three.js's points up.
  const joey = new Group(); // moves (hop, bob)
  const turn = new Group(); // rotates (look, tilt, wiggle)
  joey.add(turn);
  scene.add(joey);

  const primary = avatar.body.primary;
  const bodyMat = toon(avatar.colors.body);
  const body = new Mesh(geo(surfaceGeometry(primary)), bodyMat);
  turn.add(body);

  // Inverted-hull outline around the body, echoing the 2D figure's ink outline.
  const ol = avatar.style?.outline;
  if (ol?.enabled !== false) {
    const t = (ol?.width ?? 4) * 1.6;
    const outlineMat = new MeshBasicMaterial({ color: new Color(ol?.color ?? avatar.colors.eyes), side: BackSide });
    disposables.push(outlineMat);
    const hull = new Mesh(body.geometry, outlineMat);
    hull.scale.set((primary.width + 2 * t) / primary.width, (primary.height + 2 * t) / primary.height, (primary.depth + 2 * t) / primary.depth);
    turn.add(hull);
  }

  for (const n of avatar.body.nodes) {
    const m = new Mesh(geo(surfaceGeometry(n.surface)), toon(n.color));
    const [x = 0, y = 0, z = 0] = n.position;
    m.position.set(x, -y, z);
    const [rx = 0, ry = 0, rz = 0] = n.rotation ?? [];
    m.rotation.set(rx * DEG, -ry * DEG, -rz * DEG);
    turn.add(m);
  }

  // Eyes: two dark vertical ovals on the front of the body, sitting on its curved surface.
  const e = avatar.face?.eyes ?? {};
  const eyeMat = toon(avatar.colors.eyes);
  const eyeGeo = geo(new CapsuleGeometry(11 * (e.width ?? 1), 22 * (e.height ?? 1), 8, 20).scale(1, 1, 0.5));
  const eyes: Mesh[] = [];
  const a = primary.width / 2;
  const c = primary.depth / 2;
  for (const side of [-1, 1]) {
    const ex = side * 27 * (e.gap ?? 1);
    const ey = -10 - (e.shiftY ?? 0) * 60;
    const ez = c * Math.sqrt(Math.max(0, 1 - (ex / a) ** 2)) - 2;
    const eye = new Mesh(eyeGeo, eyeMat);
    eye.position.set(ex, ey, ez);
    eye.rotation.y = Math.asin(ex / a) * 0.9;
    turn.add(eye);
    eyes.push(eye);
  }

  const shadowTex = shadowTexture();
  const shadowMat = new MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
  disposables.push(shadowTex, shadowMat);
  const shadow = new Mesh(geo(new PlaneGeometry(260, 260)), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -126;
  scene.add(shadow);

  // ---- behaviour ----
  let mood: JoeyMood = "idle";
  let hopStart = -1;
  let hopCount = 0;
  let nextBlink = 2;
  const pointer = { x: 0, y: 0, at: -10 };
  const look = { x: 0, y: 0, z: 0 };
  const clock = new Clock();

  const onPointer = (ev: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    pointer.x = Math.max(-1, Math.min(1, (ev.clientX - cx) / (window.innerWidth / 2)));
    pointer.y = Math.max(-1, Math.min(1, (ev.clientY - cy) / (window.innerHeight / 2)));
    pointer.at = clock.elapsedTime;
  };
  window.addEventListener("pointermove", onPointer, { passive: true });

  const resize = () => {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  let visible = true;
  const io = new IntersectionObserver(([en]) => {
    visible = en.isIntersecting;
    if (visible) loop();
  });
  io.observe(canvas);

  const lerp = (from: number, to: number, k: number) => from + (to - from) * k;
  let raf = 0;
  let ready = false;

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const k = 1 - Math.exp(-dt * 6);

    // Where to look: at the pointer while it moves, otherwise a slow idle sway; moods override.
    const recent = t - pointer.at < 4;
    let ty = recent ? pointer.x * 0.5 : Math.sin(t * 0.45) * 0.22;
    let tx = recent ? pointer.y * 0.22 : 0.04;
    let tz = 0;
    if (mood === "thinking") {
      ty = 0.3 + Math.sin(t * 1.3) * 0.05;
      tx = -0.16;
      tz = Math.sin(t * 9) * 0.05;
    } else if (mood === "curious") {
      tz = 0.13;
    } else if (mood === "sleeping") {
      tx = 0.12;
      tz = -0.06;
    }
    look.y = lerp(look.y, ty, k);
    look.x = lerp(look.x, tx, k);
    look.z = lerp(look.z, tz, mood === "thinking" ? 0.5 : k);
    turn.rotation.set(look.x, look.y, look.z);

    // Breathing and a gentle bob.
    const slow = mood === "sleeping" ? 0.5 : 1;
    const breath = Math.sin(t * 2.2 * slow) * 0.014;
    let y = Math.sin(t * 2.2 * slow) * 3;
    let squash = 0;

    // Happy hop (twice when celebrating): a quick jump with a squash on take-off and landing.
    if (hopStart >= 0) {
      const p = (t - hopStart) / 0.62;
      if (p >= 1) {
        hopCount--;
        hopStart = hopCount > 0 ? t : -1;
      } else {
        y += Math.sin(Math.PI * p) * 70;
        squash = p < 0.12 ? (0.12 - p) * 0.9 : p > 0.86 ? (p - 0.86) * 0.9 : -0.04;
      }
    }
    joey.position.y = y;
    turn.scale.set(1 - breath / 2 + squash * 0.6, 1 + breath - squash, 1 - breath / 2 + squash * 0.6);
    const lift = Math.max(0, y) / 70;
    shadow.scale.setScalar(1 - lift * 0.35);
    shadowMat.opacity = 1 - lift * 0.5;

    // Blinking (and sleepy or thinking eyes).
    let eyeY = mood === "sleeping" ? 0.15 : mood === "thinking" ? 0.8 : 1;
    if (t > nextBlink) {
      const b = (t - nextBlink) / 0.14;
      if (b < 1) eyeY *= Math.abs(1 - 2 * b) * 0.9 + 0.1;
      else nextBlink = t + 2.5 + Math.random() * 3;
    }
    for (const eye of eyes) eye.scale.y = lerp(eye.scale.y, eyeY, 0.5);

    renderer.render(scene, camera);
    if (!ready) {
      ready = true;
      onReady?.();
    }
  }

  function loop() {
    cancelAnimationFrame(raf);
    const tick = () => {
      if (!visible || document.hidden) return;
      frame();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  const onVis = () => !document.hidden && loop();
  document.addEventListener("visibilitychange", onVis);
  loop();

  return {
    setMood(m) {
      if (m === mood) return;
      mood = m;
      if (m === "happy" || m === "celebrate" || m === "waking") {
        hopStart = clock.elapsedTime;
        hopCount = m === "celebrate" ? 2 : 1;
      }
    },
    dispose() {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVis);
      ro.disconnect();
      io.disconnect();
      for (const d of disposables) d.dispose();
      renderer.dispose();
    },
  };
}
