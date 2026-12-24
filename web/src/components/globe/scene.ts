// The Earth: day and night side by the real position of the sun, city lights, clouds, atmosphere, country borders and
// highlighted countries. The pins are ordinary buttons over the canvas (Globe.tsx); this file only says where they are.
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, Color, LineBasicMaterial, LineSegments, Mesh,
  PerspectiveCamera, Points, PointsMaterial, Raycaster, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, TextureLoader, Vector2, Vector3,
  WebGLRenderer, type Texture,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { countryAt, subsolar, toLatLng, toXyz, type GlobeData } from "./geo";

export type Fill = { code: string; color: string; hatched?: boolean };
export type PinPlace = { id: string; x: number; y: number; visible: boolean };
export type GlobeHandle = {
  setFills: (f: Fill[]) => void;
  setHour: (offset: number) => void;
  flyTo: (lat: number, lng: number, distance?: number) => void;
  zoom: (factor: number) => void;
  stopSpin: () => void;
  dispose: () => void;
};
type Options = {
  canvas: HTMLCanvasElement;
  data: GlobeData;
  base: string;
  pins: { id: string; lat: number; lng: number }[];
  still: boolean;
  /** On the front page: no own sky, no zoom, and the page still scrolls under a finger. */
  hero?: boolean;
  onPins: (p: PinPlace[]) => void;
  onCountry: (code: string) => void;
  onReady: () => void;
};

const VERT = `varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main(){ vUv=uv; vN=normalize(normal); vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const EARTH = `uniform sampler2D day,night,clouds,water,fills; uniform vec3 sun; uniform float drift; varying vec2 vUv; varying vec3 vN; varying vec3 vP;
void main(){
  vec3 n=normalize(vN); float s=dot(n,sun); float light=smoothstep(-.16,.26,s);
  vec3 d=texture2D(day,vUv).rgb; vec3 l=texture2D(night,vUv).rgb; float w=texture2D(water,vUv).r;
  vec3 view=normalize(cameraPosition-vP);
  float cloud=texture2D(clouds,vec2(vUv.x+drift,vUv.y)).r;
  float shade=texture2D(clouds,vec2(vUv.x+drift+.0015,vUv.y+.001)).r;
  vec3 lit=d*(.34+.98*max(s,0.))*(1.-.35*shade);
  lit+=vec3(1.,.93,.8)*w*pow(max(dot(reflect(-sun,n),view),0.),42.)*.4;
  vec3 dark=d*vec3(.13,.16,.26)+l*vec3(1.9,1.5,1.)*1.7;
  vec3 c=mix(dark,lit,light);
  c+=vec3(1.,.38,.12)*smoothstep(.2,0.,abs(s-.02))*.16;
  c=mix(c,vec3(1.)*mix(.13,1.,light),cloud*mix(.32,.62,light));
  vec4 f=texture2D(fills,vUv); c=mix(c,f.rgb*mix(.75,1.,light),f.a);
  float rim=pow(1.-max(dot(n,view),0.),3.2); c+=vec3(.28,.58,1.)*rim*(.16+.8*light);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`;
const AIR = `uniform vec3 sun; varying vec3 vN; varying vec3 vP;
void main(){ vec3 view=normalize(cameraPosition-vP); vec3 n=normalize(vN);
  float a=pow(clamp(dot(n,-view)*1.9,0.,1.),2.6); float l=smoothstep(-.45,.5,dot(n,sun));
  gl_FragColor=vec4(mix(vec3(.12,.25,.6),vec3(.32,.65,1.),l),a*(.18+.95*l)); }`;

export function mountGlobe({ canvas, data, base, pins, still, hero, onPins, onCountry, onReady }: Options): GlobeHandle {
  const small = matchMedia("(max-width: 767px)").matches;
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new Scene();
  if (!hero) scene.background = new Color("#05070f");
  const camera = new PerspectiveCamera(38, 1, 0.01, 60);
  const start = toXyz(28, 32, hero ? 3.35 : small ? 5 : 3.3);
  camera.position.set(...start);

  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enablePan: false, enableDamping: !still, dampingFactor: 0.07, minDistance: 1.22, maxDistance: 6.5, rotateSpeed: 0.55, zoomSpeed: 0.7, autoRotate: !still, autoRotateSpeed: 0.22 });

  if (hero) {
    controls.enableZoom = false;
    canvas.style.touchAction = "pan-y";
  }

  let alive = true;
  let dirty = true;
  const loader = new TextureLoader();
  let left = 4;
  const load = (name: string, srgb = false): Texture => {
    const t = loader.load(`${base}/${name}.webp`, () => {
      dirty = true;
      if (--left === 0 && alive) onReady();
    });
    if (srgb) t.colorSpace = SRGBColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  };

  // Highlighted countries are painted on a flat map that wraps the sphere.
  const map = document.createElement("canvas");
  map.width = small ? 2048 : 4096;
  map.height = map.width / 2;
  const ctx = map.getContext("2d")!;
  const fills = new CanvasTexture(map);
  fills.colorSpace = SRGBColorSpace;
  fills.anisotropy = 4;

  const sun = new Vector3();
  const uniforms = {
    day: { value: load(small ? "day-small" : "day", true) }, night: { value: load("night", true) }, clouds: { value: load("clouds") },
    water: { value: load("water") }, fills: { value: fills }, sun: { value: sun }, drift: { value: 0 },
  };
  const sphere = new SphereGeometry(1, 96, 64);
  const earth = new Mesh(sphere, new ShaderMaterial({ vertexShader: VERT, fragmentShader: EARTH, uniforms }));
  const air = new Mesh(new SphereGeometry(1.085, 64, 48), new ShaderMaterial({ vertexShader: VERT, fragmentShader: AIR, uniforms: { sun: { value: sun } }, side: BackSide, transparent: true, blending: AdditiveBlending, depthWrite: false }));
  scene.add(earth, air);

  const seg: number[] = [];
  for (const line of data.borders)
    for (let i = 0; i + 3 < line.length; i += 2) seg.push(...toXyz(line[i + 1], line[i], 1.0015), ...toXyz(line[i + 3], line[i + 2], 1.0015));
  const borderGeo = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(seg), 3));
  const borders = new LineSegments(borderGeo, new LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.42 }));
  scene.add(borders);

  // Stars at fixed pseudo-random places, so the sky is the same every time.
  const stars: number[] = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 1400; i++) stars.push(...toXyz((Math.asin(rnd() * 2 - 1) * 180) / Math.PI, rnd() * 360 - 180, 30));
  if (!hero) scene.add(new Points(new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(stars), 3)), new PointsMaterial({ color: "#cfd8f0", size: 0.05, transparent: true, opacity: 0.75 })));

  let hour = 0;
  const setSun = () => {
    const [lat, lng] = subsolar(new Date(Date.now() + hour * 36e5));
    sun.set(...toXyz(lat, lng)).normalize();
    dirty = true;
  };
  setSun();

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas.parentElement!;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    dirty = true;
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas.parentElement!);
  resize();

  // A tap that did not turn the globe picks the country under it.
  const ray = new Raycaster();
  let down: [number, number] | null = null;
  const onDown = (e: PointerEvent) => {
    down = [e.clientX, e.clientY];
    controls.autoRotate = false;
  };
  const onUp = (e: PointerEvent) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
    const hit = ray.intersectObject(earth)[0];
    if (hit) onCountry(countryAt(data, ...toLatLng(hit.point.x, hit.point.y, hit.point.z)));
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerup", onUp);
  controls.addEventListener("change", () => (dirty = true));

  const places = pins.map((p) => ({ id: p.id, v: new Vector3(...toXyz(p.lat, p.lng, 1.002)) }));
  const tmp = new Vector3();
  let fly: { from: Vector3; to: Vector3; t: number } | null = null;
  let onScreen = true;
  const io = new IntersectionObserver(([e]) => (onScreen = e.isIntersecting));
  io.observe(canvas);

  // A device that cannot keep up gets a coarser picture first, then a globe that only moves when it is
  // touched: a turning Earth must never make the page around it stutter.
  let calm = still;
  let slow = 0;
  const pace = (gap: number) => {
    if (calm || gap > 5000) return;
    slow = gap > 70 ? slow + 1 : Math.max(0, slow - 1);
    if (slow < 8) return;
    slow = 0;
    if (renderer.getPixelRatio() > 1) return renderer.setPixelRatio(1);
    calm = true;
    controls.autoRotate = false;
    canvas.dataset.motion = "calm";
  };

  let last = performance.now();
  let ran = false;
  const frame = (now: number) => {
    const gap = now - last;
    const dt = Math.min(0.05, gap / 1000);
    last = now;
    if (!onScreen || document.hidden) {
      ran = false;
      return;
    }
    if (ran) pace(gap);
    ran = true;
    if (fly) {
      fly.t = still ? 1 : Math.min(1, fly.t + dt / 1.1);
      const k = 1 - (1 - fly.t) ** 3;
      const len = fly.from.length() + (fly.to.length() - fly.from.length()) * k;
      // Along the surface, not through the Earth; the tiny offset settles exactly opposite points.
      tmp.copy(fly.from).normalize().lerp(tmp.clone().copy(fly.to).normalize(), k);
      if (tmp.lengthSq() < 0.01) tmp.y += 0.3;
      camera.position.copy(tmp.normalize().multiplyScalar(len));
      if (fly.t >= 1) fly = null;
      dirty = true;
    }
    controls.update(dt);
    if (!calm) {
      uniforms.drift.value = (uniforms.drift.value + dt * 0.00035) % 1;
      dirty = true;
    }
    if (!dirty) return;
    dirty = false;
    // Nearer: slower turning and fainter clouds of motion, so small countries can be hit.
    controls.rotateSpeed = 0.12 + (camera.position.length() - 1) * 0.2;
    renderer.render(scene, camera);
    const { clientWidth: w, clientHeight: h } = canvas;
    const eye = camera.position;
    onPins(places.map(({ id, v }) => {
      const visible = tmp.copy(eye).sub(v).dot(v) > 0;
      tmp.copy(v).project(camera);
      return { id, x: ((tmp.x + 1) / 2) * w, y: ((1 - tmp.y) / 2) * h, visible };
    }));
  };
  renderer.setAnimationLoop(frame);

  return {
    setFills(list) {
      ctx.clearRect(0, 0, map.width, map.height);
      const X = (lng: number) => ((lng + 180) / 360) * map.width;
      const Y = (lat: number) => ((90 - lat) / 180) * map.height;
      for (const f of list) {
        const c = new Path2D();
        for (const shape of data.countries) {
          if (shape.code !== f.code) continue;
          for (const ring of shape.polys.flat())
            for (const turn of [-360, 0, 360]) {
              c.moveTo(X(ring[0] + turn), Y(ring[1]));
              for (let i = 2; i < ring.length; i += 2) c.lineTo(X(ring[i] + turn), Y(ring[i + 1]));
              c.closePath();
            }
        }
        ctx.globalAlpha = 0.58;
        ctx.fillStyle = f.color;
        if (f.hatched) {
          const p = document.createElement("canvas");
          p.width = p.height = 8;
          const g = p.getContext("2d")!;
          g.fillStyle = f.color;
          g.fillRect(0, 0, 8, 3);
          ctx.fillStyle = ctx.createPattern(p, "repeat")!;
        }
        ctx.fill(c, "evenodd");
        ctx.globalAlpha = 0.95;
        ctx.strokeStyle = f.color;
        ctx.lineWidth = map.width / 2048;
        ctx.stroke(c);
      }
      fills.needsUpdate = true;
      dirty = true;
    },
    setHour(offset) {
      hour = offset;
      setSun();
    },
    flyTo(lat, lng, distance = 2.3) {
      controls.autoRotate = false;
      fly = { from: camera.position.clone(), to: new Vector3(...toXyz(lat, lng, small ? distance * 1.2 : distance)), t: 0 };
    },
    zoom(factor) {
      controls.autoRotate = false;
      const d = Math.max(controls.minDistance, Math.min(controls.maxDistance, 1 + (camera.position.length() - 1) * factor));
      fly = { from: camera.position.clone(), to: camera.position.clone().setLength(d), t: 0 };
    },
    stopSpin() {
      controls.autoRotate = false;
    },
    dispose() {
      alive = false;
      renderer.setAnimationLoop(null);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      controls.dispose();
      scene.traverse((o) => {
        const m = o as Mesh;
        m.geometry?.dispose();
        (m.material as ShaderMaterial | undefined)?.dispose?.();
      });
      for (const u of [uniforms.day, uniforms.night, uniforms.clouds, uniforms.water, uniforms.fills]) u.value.dispose();
      renderer.dispose();
    },
  };
}
