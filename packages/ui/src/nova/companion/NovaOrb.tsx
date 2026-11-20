'use client';
// Ported from Arnav's Nova frontend (S2.2.3): the blue orb, Nova's face (Arnav, 21 Nov 2026: "The blue orb").
// Nova as a living orb: raymarched plasma inside a glass sphere, two tumbling satin rings, and eyes that find you.
// Takes the same props as NovaMascot so either can stand in for the other. Mood drives the motion — idle drifts,
// speaking pulses with each word, thinking squints and spins the rings up, alert turns the plasma ruby.
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { useReducedMotion } from 'framer-motion';
import clsx from 'clsx';
import { novaPulse } from './voice';
import type { Mood } from './store';

interface Props {
  mood: Mood;
  size: number;
  className?: string;
  /** Eyes follow the pointer when nothing else asks for them. */
  follow?: boolean;
  /** Where to look, -1..1 on each axis (y down); overrides the pointer. */
  look?: { x: number; y: number } | null;
}

type Palette = { deep: THREE.Color; mid: THREE.Color; hot: THREE.Color; rim: THREE.Color; halo: THREE.Color };
const pal = (deep: string, mid: string, hot: string, rim: string, halo: string): Palette => ({
  deep: new THREE.Color(deep),
  mid: new THREE.Color(mid),
  hot: new THREE.Color(hot),
  rim: new THREE.Color(rim),
  halo: new THREE.Color(halo),
});
const ARC = pal('#0b2f8a', '#1f8cff', '#2cffff', '#2f63ff', '#1d55ff');
const RUBY = pal('#3a0814', '#c21d3a', '#ff6b7a', '#ff3b55', '#ff2f4f');

const MOODS: Record<
  Mood,
  { speed: number; intensity: number; ring: number; eyeY: number; eyeS: number; glow: number; alert: number }
> = {
  idle: { speed: 1, intensity: 1, ring: 1, eyeY: 1, eyeS: 1, glow: 0.3, alert: 0 },
  speaking: { speed: 1.3, intensity: 1.25, ring: 0.6, eyeY: 1, eyeS: 1.1, glow: 0.5, alert: 0 },
  thinking: { speed: 2.4, intensity: 1.15, ring: 2.6, eyeY: 0.45, eyeS: 1, glow: 0.4, alert: 0 },
  alert: { speed: 1.6, intensity: 1.2, ring: 1.4, eyeY: 0.7, eyeS: 1, glow: 0.5, alert: 1 },
};
const THINK_LOOK = { x: 0.7, y: -0.8 };

// 3D simplex noise (Ashima Arts, MIT).
const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);
  const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));
  vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);
  vec3 l=1.0-g;
  vec3 i1=min(g.xyz,l.zxy);
  vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;
  vec3 x2=x0-i2+C.yyy;
  vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;
  vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z);
  vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;
  vec4 y=y_*ns.x+ns.yyyy;
  vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);
  vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;
  vec4 s1=floor(b1)*2.0+1.0;
  vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
  vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);
  vec3 p1=vec3(a0.zw,h.y);
  vec3 p2=vec3(a1.xy,h.z);
  vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
  m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

// The glass ball: march a ray through the sphere, gather ridged, domain-warped noise as glowing smoke,
// then lay a dark tinted shell with a thin rim and a highlight over it.
const plasmaVertex = /* glsl */ `
  varying vec3 vPos;
  void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const plasmaFragment = /* glsl */ `
  uniform float uTime, uIntensity;
  uniform vec3 uCamObj, uDeep, uMid, uHot, uBody, uRim;
  varying vec3 vPos;
  ${NOISE}
  float fbm(vec3 p) {
    float a = 0.5, s = 0.0;
    for (int i = 0; i < 3; i++) { s += a * snoise(p); p = p * 2.02 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
    return s;
  }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec3 ro = uCamObj;
    vec3 rd = normalize(vPos - ro);
    float b = dot(ro, rd);
    float h = sqrt(max(b * b - (dot(ro, ro) - 1.0), 0.0));
    float t0 = -b - h, t1 = -b + h;
    float dt = (t1 - t0) / float(STEPS);
    float t = t0 + dt * hash(gl_FragCoord.xy); // jitter hides step banding
    float T = uTime;
    vec3 col = vec3(0.0);
    float trans = 1.0;
    for (int i = 0; i < STEPS; i++) {
      vec3 p = ro + rd * t;
      vec3 q = p * 0.8;
      vec2 w = vec2(snoise(q * 0.6 + vec3(0.0, 0.0, T * 0.11)), snoise(q * 0.6 + vec3(7.3, 2.1, -T * 0.09)));
      q += 1.1 * vec3(w.x, w.y, w.x * w.y);
      float ridge = clamp(1.0 - abs(fbm(q + vec3(0.0, T * 0.16, T * 0.05))), 0.0, 1.0);
      float mask = smoothstep(-0.35, 0.35, snoise(p * 0.9 + vec3(3.0, -T * 0.07, 1.0))); // dark voids between tendrils
      float d = pow(ridge, 10.0) * mask * smoothstep(1.0, 0.9, length(p));
      vec3 c = mix(uDeep, uMid, smoothstep(0.7, 0.92, ridge));
      c = mix(c, uHot, smoothstep(0.93, 0.995, ridge));
      float a = d * dt * 4.2 * uIntensity;
      col += trans * c * a * (0.5 + 1.1 * d);
      trans *= exp(-a * 0.5);
      t += dt;
    }
    vec3 n = normalize(vPos);
    float ndv = clamp(dot(n, -rd), 0.0, 1.0);
    float fres = pow(1.0 - ndv, 2.6);
    float rim = pow(1.0 - ndv, 7.0);
    col += uBody * trans;
    col += uRim * (fres * 0.35 + rim * 1.4);
    vec3 L = normalize(vec3(-0.55, 0.7, 0.55));
    float s = max(dot(reflect(rd, n), L), 0.0);
    col += vec3(0.85, 0.92, 1.0) * pow(s, 90.0) * 0.9 + vec3(0.5, 0.7, 1.0) * pow(s, 12.0) * 0.06;
    gl_FragColor = vec4(col, clamp(0.88 + fres * 0.12 + dot(col, vec3(0.25)), 0.0, 1.0));
  }`;

const sparkVertex = /* glsl */ `
  attribute float aSeed;
  uniform float uTime, uPR;
  varying vec3 vCol; varying float vTw;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = uPR * (1.2 + 1.6 * fract(aSeed * 13.7)) * (6.0 / -mv.z);
    vTw = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * (0.8 + aSeed * 2.5) + aSeed * 40.0));
    vCol = color;
    gl_Position = projectionMatrix * mv;
  }`;
const sparkFragment = /* glsl */ `
  varying vec3 vCol; varying float vTw;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.0, d) * vTw;
    gl_FragColor = vec4(vCol * a * 0.9, a);
  }`;

// Additive glow on a camera-facing quad. uRing > 0 gives a band hugging that radius (the halo); 0 gives a soft blob (eye glow).
const glowVertex = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const glowFragment = /* glsl */ `
  uniform vec3 uColor; uniform float uStrength, uRing, uSpan;
  varying vec2 vUv;
  void main() {
    float r = length(vUv - 0.5) * uSpan;
    float g = uRing > 0.0
      ? exp(-pow(max(r - uRing, 0.0) * 6.0, 1.3)) * smoothstep(uRing - 0.08, uRing + 0.02, r)
      : exp(-r * r * 3.0);
    // Additive blending scales by alpha, so put the falloff there: the quad's corners stay fully transparent.
    gl_FragColor = vec4(uColor * uStrength, g);
  }`;

const glowMaterial = (color: THREE.Color, strength: number, ring: number, span: number) =>
  new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: color.clone() },
      uStrength: { value: strength },
      uRing: { value: ring },
      uSpan: { value: span },
    },
    vertexShader: glowVertex,
    fragmentShader: glowFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

function RoomLight() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04).texture;
    scene.environment = env;
    return () => {
      scene.environment = null;
      env.dispose();
      room.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

function Orb({
  mood,
  still,
  steps,
  gaze,
  look,
}: {
  mood: Mood;
  still: boolean;
  steps: number;
  gaze: React.RefObject<{ x: number; y: number }>;
  look: Props['look'];
}) {
  const dpr = useThree((s) => s.viewport.dpr);
  const invalidate = useThree((s) => s.invalidate);
  const orb = useRef<THREE.Group>(null!);
  const plasma = useRef<THREE.Mesh>(null!);
  const sparks = useRef<THREE.Points>(null!);
  const eyes = useRef<THREE.Group>(null!);
  const pivotA = useRef<THREE.Group>(null!);
  const pivotB = useRef<THREE.Group>(null!);
  const ringA = useRef<THREE.Mesh>(null!);
  const ringB = useRef<THREE.Mesh>(null!);
  const core = useRef<THREE.PointLight>(null!);
  const live = useRef({ ...MOODS.idle });
  const clock = useRef({ plasma: 0, ring: 0, elapsed: 0, voice: 0, blink: -1, nextBlink: 2.5 });

  const mats = useMemo(() => {
    const plasmaMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 1 },
        uCamObj: { value: new THREE.Vector3() },
        uDeep: { value: ARC.deep.clone() },
        uMid: { value: ARC.mid.clone() },
        uHot: { value: ARC.hot.clone() },
        uBody: { value: new THREE.Color('#021a2c') },
        uRim: { value: ARC.rim.clone() },
      },
      defines: { STEPS: steps },
      vertexShader: plasmaVertex,
      fragmentShader: plasmaFragment,
      transparent: true,
      depthWrite: false,
    });
    const sparkMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPR: { value: 1 } },
      vertexShader: sparkVertex,
      fragmentShader: sparkFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
    });
    const ring = new THREE.MeshPhysicalMaterial({
      color: 0xb4c1d4,
      roughness: 0.4,
      metalness: 0,
      clearcoat: 0.3,
      clearcoatRoughness: 0.4,
      envMapIntensity: 0.3,
    });
    const eye = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xeaf2ff).multiplyScalar(1.6),
      transparent: true,
      depthWrite: false,
    });
    const halo = glowMaterial(ARC.halo, 0.3, 0.98, 4.4);
    const eyeGlow = glowMaterial(new THREE.Color('#7fc8ff'), 0.4, 0, 2.6);
    return { plasmaMat, sparkMat, ring, eye, halo, eyeGlow };
  }, [steps]);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);

  const sparkGeo = useMemo(() => {
    const n = steps < 24 ? 220 : 480;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    const green = new THREE.Color('#9dffb8');
    const white = new THREE.Color('#e8f4ff');
    const v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      v.randomDirection().multiplyScalar(Math.cbrt(Math.random()) * 0.96);
      pos.set([v.x, v.y, v.z], i * 3);
      const c = Math.random() < 0.55 ? green : white;
      col.set([c.r, c.g, c.b], i * 3);
      seed[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    return g;
  }, [steps]);
  useEffect(() => () => sparkGeo.dispose(), [sparkGeo]);

  // In reduced-motion mode the canvas renders on demand, so redraw when the mood changes.
  useEffect(() => invalidate(), [mood, invalidate]);

  const tmp = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const c = clock.current;
    const L = live.current;
    const target = MOODS[mood];
    const k = still ? 1 : 1 - Math.exp(-dt * 4);
    for (const key of Object.keys(L) as (keyof typeof L)[])
      L[key] = THREE.MathUtils.lerp(L[key], target[key], k);

    if (!still) {
      c.elapsed += dt;
      c.plasma += dt * L.speed;
      c.ring += dt * L.ring;
    }
    // Words bump novaPulse; let it fall away so the orb pulses per word.
    novaPulse.value = Math.max(0, novaPulse.value - dt * 3.2);
    c.voice = mood === 'speaking' && !still ? Math.max(c.voice - dt * 3.2, novaPulse.value) : 0;

    // Colour: lerp the arc palette toward ruby on alert.
    const u = mats.plasmaMat.uniforms;
    u.uDeep!.value.lerpColors(ARC.deep, RUBY.deep, L.alert);
    u.uMid!.value.lerpColors(ARC.mid, RUBY.mid, L.alert);
    u.uHot!.value.lerpColors(ARC.hot, RUBY.hot, L.alert);
    u.uRim!.value.lerpColors(ARC.rim, RUBY.rim, L.alert);
    mats.halo.uniforms.uColor!.value.lerpColors(ARC.halo, RUBY.halo, L.alert);
    core.current.color.lerpColors(ARC.mid, RUBY.mid, L.alert);

    u.uTime!.value = c.plasma;
    u.uIntensity!.value = L.intensity + c.voice * 0.5;
    u.uCamObj!.value.copy(plasma.current.worldToLocal(tmp.copy(state.camera.position)));
    mats.sparkMat.uniforms.uTime!.value = c.plasma;
    mats.sparkMat.uniforms.uPR!.value = dpr;
    mats.halo.uniforms.uStrength!.value = L.glow + c.voice * 0.25;
    orb.current.scale.setScalar(1 + c.voice * 0.03);
    sparks.current.rotation.y = c.plasma * 0.05;

    // Rings tumble between an X and edge-on.
    const tilt = 0.45 + 0.38 * Math.sin(c.ring * 0.3);
    pivotA.current.rotation.set(0, 0.18 * Math.sin(c.ring * 0.21), tilt);
    pivotB.current.rotation.set(0, 0.18 * Math.sin(c.ring * 0.21), -tilt);
    ringA.current.rotation.y = 1.12 + 0.34 * Math.sin(c.ring * 0.45);
    ringB.current.rotation.y = -(1.12 + 0.34 * Math.sin(c.ring * 0.45 + 0.8));

    // Where to look: an explicit target, then thinking's glance up-right, then the pointer.
    const g = look ?? (mood === 'thinking' ? THINK_LOOK : (gaze.current ?? { x: 0, y: 0 }));
    orb.current.rotation.y = THREE.MathUtils.lerp(orb.current.rotation.y, g.x * 0.16, k);
    orb.current.rotation.x = THREE.MathUtils.lerp(orb.current.rotation.x, g.y * 0.1, k);
    eyes.current.position.x = THREE.MathUtils.lerp(eyes.current.position.x, g.x * 0.08, k);
    eyes.current.position.y = THREE.MathUtils.lerp(eyes.current.position.y, 0.3 - g.y * 0.06, k);

    let blink = 1;
    if (!still) {
      if (c.blink < 0 && c.elapsed > c.nextBlink) c.blink = 0;
      if (c.blink >= 0) {
        c.blink += dt / 0.16;
        blink = 1 - Math.sin(Math.min(c.blink, 1) * Math.PI) * 0.92;
        if (c.blink >= 1) {
          c.blink = -1;
          c.nextBlink = c.elapsed + 2.5 + Math.random() * 3.5;
        }
      }
    }
    eyes.current.scale.set(L.eyeS, L.eyeS * L.eyeY * blink, 1);
  });

  return (
    <>
      <RoomLight />
      <ambientLight color="#8899bb" intensity={0.25} />
      <directionalLight position={[-3, 4, 5]} intensity={0.9} />
      <pointLight ref={core} intensity={3} distance={4.5} decay={1.6} />

      <mesh position-z={-0.05} material={mats.halo} renderOrder={0}>
        <planeGeometry args={[4.4, 4.4]} />
      </mesh>

      <group ref={orb}>
        <mesh ref={plasma} material={mats.plasmaMat} renderOrder={1}>
          <sphereGeometry args={[1, 96, 64]} />
        </mesh>
        <points ref={sparks} geometry={sparkGeo} material={mats.sparkMat} renderOrder={2} />
        <group ref={eyes} position={[0, 0.3, 0.9]}>
          {[-0.27, 0.27].map((x) => (
            <group key={x} position-x={x}>
              <mesh material={mats.eyeGlow} renderOrder={3}>
                <planeGeometry args={[0.55, 0.55]} />
              </mesh>
              <mesh material={mats.eye} renderOrder={4}>
                <circleGeometry args={[0.125, 48]} />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {[
        { pivot: pivotA, ring: ringA },
        { pivot: pivotB, ring: ringB },
      ].map(({ pivot, ring }, i) => (
        <group key={i} ref={pivot}>
          <mesh ref={ring} material={mats.ring}>
            <torusGeometry args={[1.32, 0.075, 40, 200]} />
          </mesh>
        </group>
      ))}
    </>
  );
}

export default function NovaOrb({ mood, size, className, follow = true, look = null }: Props) {
  const reduce = useReducedMotion() ?? false;
  const wrap = useRef<HTMLDivElement>(null);
  const gaze = useRef({ x: 0, y: 0 });
  const [onScreen, setOnScreen] = useState(true);

  // Eyes track the pointer.
  useEffect(() => {
    if (reduce || !follow || look) return;
    const onMove = (e: PointerEvent) => {
      const r = wrap.current?.getBoundingClientRect();
      if (!r) return;
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const d = Math.max(1, Math.hypot(dx, dy));
      const k = Math.min(1, d / 260);
      gaze.current = { x: (dx / d) * k, y: (dy / d) * k };
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [reduce, follow, look]);

  // Stop rendering while scrolled out of view.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOnScreen(e!.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Raymarch cost scales with pixels, so small orbs take fewer steps.
  const steps = size < 140 ? 18 : size < 320 ? 26 : 34;

  return (
    <div
      ref={wrap}
      role="img"
      data-mood={mood}
      aria-label={`Nova, ${mood === 'speaking' ? 'talking' : mood === 'thinking' ? 'thinking' : mood === 'alert' ? 'flagging something' : 'listening'}`}
      className={clsx('relative shrink-0', className)}
      style={{ width: size, height: size }}
    >
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0, 5.1], fov: 35 }}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        frameloop={!onScreen ? 'never' : reduce ? 'demand' : 'always'}
      >
        <Orb mood={mood} still={reduce} steps={steps} gaze={gaze} look={look} />
      </Canvas>
    </div>
  );
}
