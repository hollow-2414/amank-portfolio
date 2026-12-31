'use client';

import { Canvas, useFrame } from '@react-three/fiber';
import { Float, Instance, Instances } from '@react-three/drei';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

function BotanicalWorld() {
  const root = useRef<THREE.Group>(null);
  const liquidMaterial = useMemo(() => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uTime; varying vec2 vUv; float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);} void main(){float n=noise(vUv*4.0+uTime*.08);float glow=smoothstep(.15,.85,n);gl_FragColor=vec4(vec3(.08,.18,.10)+vec3(.08,.16,.09)*glow,.32);}',
  }), []);

  useFrame(({ clock }, delta) => {
    if (root.current) {
      root.current.rotation.y += delta * 0.025;
      root.current.position.y = Math.sin(clock.elapsedTime * 0.35) * 0.04;
    }
    liquidMaterial.uniforms.uTime.value = clock.elapsedTime;
  });

  return (
    <group ref={root}>
      <mesh position={[0, 0, -1.8]}>
        <planeGeometry args={[12, 8]} />
        <primitive object={liquidMaterial} attach="material" />
      </mesh>
      <ambientLight intensity={1.2} />
      <directionalLight position={[3, 5, 4]} intensity={2} color="#d8efc7" />
      <Instances limit={42}>
        <sphereGeometry args={[0.08, 8, 8]} />
        <meshStandardMaterial color="#b4d99c" emissive="#294c2d" emissiveIntensity={0.3} />
        {Array.from({ length: 42 }, (_, index) => (
          <Instance key={index} position={[(index % 7 - 3) * 0.58, ((index * 13) % 9 - 4) * 0.23, Math.sin(index) * 0.8]} scale={0.5 + (index % 4) * 0.18} />
        ))}
      </Instances>
      <Float speed={1.5} rotationIntensity={0.2} floatIntensity={0.2}>
        <mesh position={[-1.1, 0.1, 0]} rotation={[0, 0.2, -0.45]}>
          <coneGeometry args={[0.65, 1.9, 5]} />
          <meshStandardMaterial color="#466f4a" roughness={0.8} />
        </mesh>
        <mesh position={[1.2, 0.2, -0.2]} rotation={[0, -0.3, 0.4]}>
          <coneGeometry args={[0.5, 1.5, 5]} />
          <meshStandardMaterial color="#5a8c58" roughness={0.8} />
        </mesh>
      </Float>
    </group>
  );
}

export function GardenScene() {
  return (
    <div className="garden-canvas">
      <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0, 5], fov: 45 }} fallback={<div className="webgl-fallback">A quiet field of ideas.</div>}>
        <BotanicalWorld />
      </Canvas>
    </div>
  );
}
