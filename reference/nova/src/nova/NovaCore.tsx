// Nova's living core: glowing distorted heart, fresnel halo, wire shell, orbit rings and a particle cloud.
// Motion encodes state — idle breathes, thinking spins up, speaking pulses with each word, alert turns amber.
import { Canvas, useFrame } from '@react-three/fiber';
import { MeshDistortMaterial } from '@react-three/drei';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useReducedMotion } from 'framer-motion';
import { novaPulse } from './voice';
import type { Mood } from './store';

const ARC = new THREE.Color('#5CE1FF');
const ARC_DEEP = new THREE.Color('#1B6CFF');
const AMBER = new THREE.Color('#FFB547');

const fresnelVertex = /* glsl */ `
  varying vec3 vNormal; varying vec3 vView;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;
const fresnelFragment = /* glsl */ `
  uniform vec3 uColor; uniform float uIntensity;
  varying vec3 vNormal; varying vec3 vView;
  void main() {
    float f = pow(1.0 - abs(dot(vNormal, vView)), 2.6);
    gl_FragColor = vec4(uColor, f * uIntensity);
  }`;

function Core({ mood, still }: { mood: Mood; still: boolean }) {
  const group = useRef<THREE.Group>(null!);
  const heart = useRef<THREE.Mesh>(null!);
  const shell = useRef<THREE.Mesh>(null!);
  const ring1 = useRef<THREE.Mesh>(null!);
  const ring2 = useRef<THREE.Mesh>(null!);
  const dots = useRef<THREE.Points>(null!);
  const halo = useRef<THREE.ShaderMaterial>(null!);
  const distort = useRef<{ distort: number; speed: number; color: THREE.Color; emissive: THREE.Color }>(null!);
  const energy = useRef(0);

  const particles = useMemo(() => {
    const n = 420;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = 1.55 + Math.random() * 0.75;
      const t = Math.random() * Math.PI * 2;
      const p = Math.acos(2 * Math.random() - 1);
      arr.set([r * Math.sin(p) * Math.cos(t), r * Math.sin(p) * Math.sin(t) * 0.55, r * Math.cos(p)], i * 3);
    }
    return arr;
  }, []);

  const haloUniforms = useMemo(() => ({ uColor: { value: ARC.clone() }, uIntensity: { value: 1.4 } }), []);

  useFrame((state, dt) => {
    if (still) return;
    const t = state.clock.elapsedTime;
    novaPulse.value = Math.max(0, novaPulse.value - dt * 3.2);
    const target = mood === 'speaking' ? 0.55 + novaPulse.value * 0.45 + Math.sin(t * 9) * 0.08 : mood === 'thinking' ? 0.7 : mood === 'alert' ? 0.45 : 0.18 + Math.sin(t * 1.3) * 0.06;
    energy.current = THREE.MathUtils.damp(energy.current, target, 6, dt);
    const e = energy.current;
    const spin = mood === 'thinking' ? 2.6 : 1;
    const color = mood === 'alert' ? AMBER : ARC;

    heart.current.scale.setScalar(0.72 + e * 0.12);
    if (distort.current) {
      distort.current.distort = 0.28 + e * 0.32;
      distort.current.speed = 1.5 + e * 3;
      distort.current.color.lerp(color, 0.08);
      distort.current.emissive.lerp(mood === 'alert' ? AMBER : ARC_DEEP, 0.08);
    }
    halo.current.uniforms.uIntensity.value = 1.1 + e * 1.4;
    halo.current.uniforms.uColor.value.lerp(color, 0.08);
    shell.current.rotation.y += dt * 0.25 * spin;
    shell.current.rotation.x += dt * 0.08 * spin;
    ring1.current.rotation.z += dt * 0.6 * spin;
    ring2.current.rotation.z -= dt * 0.42 * spin;
    dots.current.rotation.y += dt * 0.07 * spin;
    group.current.position.y = Math.sin(t * 1.1) * 0.06;
  });

  return (
    <group ref={group}>
      {/* white-hot centre */}
      <mesh scale={0.34}>
        <sphereGeometry args={[1, 32, 32]} />
        <meshBasicMaterial color="#EFFFFF" toneMapped={false} />
      </mesh>
      <mesh scale={0.5}>
        <sphereGeometry args={[1, 32, 32]} />
        <meshBasicMaterial color={ARC} transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* energy shell that ripples with speech */}
      <mesh ref={heart}>
        <icosahedronGeometry args={[1, 24]} />
        {/* @ts-expect-error drei's material ref type */}
        <MeshDistortMaterial ref={distort} color={ARC} emissive={ARC_DEEP} emissiveIntensity={1.4} roughness={0.25} metalness={0.1} distort={0.3} speed={2} transparent opacity={0.42} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh scale={1.32}>
        <sphereGeometry args={[1, 48, 48]} />
        <shaderMaterial ref={halo} vertexShader={fresnelVertex} fragmentShader={fresnelFragment} uniforms={haloUniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.BackSide} />
      </mesh>
      <mesh ref={shell} scale={1.12}>
        <icosahedronGeometry args={[1, 1]} />
        <meshBasicMaterial color={ARC} wireframe transparent opacity={0.16} />
      </mesh>
      <mesh ref={ring1} rotation={[Math.PI / 2.3, 0.2, 0]}>
        <torusGeometry args={[1.5, 0.016, 8, 128]} />
        <meshBasicMaterial color={ARC} transparent opacity={0.95} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      <mesh ref={ring2} rotation={[Math.PI / 1.7, -0.5, 0.4]}>
        <torusGeometry args={[1.78, 0.01, 8, 128]} />
        <meshBasicMaterial color={ARC} transparent opacity={0.55} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      <points ref={dots}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[particles, 3]} />
        </bufferGeometry>
        <pointsMaterial color={ARC} size={0.022} transparent opacity={0.75} sizeAttenuation blending={THREE.AdditiveBlending} depthWrite={false} />
      </points>
      <ambientLight intensity={0.5} />
      <pointLight position={[2, 2, 3]} intensity={30} color="#9BEFFF" />
      <pointLight position={[-3, -1, -2]} intensity={12} color="#1B6CFF" />
    </group>
  );
}

export default function NovaCore({ mood, className }: { mood: Mood; className?: string }) {
  const reduce = useReducedMotion() ?? false;
  return (
    <div className={className} aria-hidden>
      <Canvas dpr={[1, 2]} camera={{ position: [0, 0, 5.2], fov: 38 }} gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }} frameloop={reduce ? 'demand' : 'always'}>
        <Core mood={mood} still={reduce} />
      </Canvas>
    </div>
  );
}
