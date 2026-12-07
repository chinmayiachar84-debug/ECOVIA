import React, { useMemo, useRef } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { BodySystemId, SystemStateEstimate } from '@shared/types';

interface HumanAnatomyModelProps {
  selectedSystem: BodySystemId | null;
  onSelectSystem: (system: BodySystemId) => void;
  isolateSelected: boolean;
  systems?: Record<BodySystemId, SystemStateEstimate>;
}

function makeTubeGeometry(points: [number, number, number][], radius: number, tubularSegments = 36): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return new THREE.TubeGeometry(curve, tubularSegments, radius, 10, false);
}

export const HumanAnatomyModel: React.FC<HumanAnatomyModelProps> = ({
  selectedSystem,
  onSelectSystem,
  isolateSelected,
  systems,
}) => {
  const heartRef = useRef<THREE.Group>(null);
  const lungsRef = useRef<THREE.Group>(null);
  const brainPulseRef = useRef<THREE.Group>(null);
  const scanRingRef = useRef<THREE.Mesh>(null);

  // Pre-build anatomical curves for vascular, respiratory, digestive, skeletal, and nervous systems
  const geometries = useMemo(() => {
    const aorta = makeTubeGeometry(
      [
        [0.03, 1.33, 0.04],
        [0.02, 1.44, 0.03],
        [-0.02, 1.47, 0.0],
        [-0.02, 1.24, -0.02],
        [-0.01, 0.94, -0.01],
      ],
      0.015,
    );
    const carotidLeft = makeTubeGeometry(
      [
        [0.0, 1.45, 0.02],
        [-0.03, 1.57, 0.01],
        [-0.04, 1.73, 0.01],
      ],
      0.008,
    );
    const carotidRight = makeTubeGeometry(
      [
        [0.02, 1.45, 0.02],
        [0.04, 1.57, 0.01],
        [0.04, 1.73, 0.01],
      ],
      0.008,
    );
    const femoralLeft = makeTubeGeometry(
      [
        [-0.01, 0.94, -0.01],
        [-0.09, 0.85, 0.01],
        [-0.11, 0.52, 0.02],
        [-0.11, 0.18, 0.0],
      ],
      0.009,
    );
    const femoralRight = makeTubeGeometry(
      [
        [-0.01, 0.94, -0.01],
        [0.09, 0.85, 0.01],
        [0.11, 0.52, 0.02],
        [0.11, 0.18, 0.0],
      ],
      0.009,
    );
    const armVesselsLeft = makeTubeGeometry(
      [
        [-0.02, 1.45, 0.01],
        [-0.19, 1.44, 0.0],
        [-0.27, 1.18, 0.0],
        [-0.31, 0.92, 0.02],
      ],
      0.007,
    );
    const armVesselsRight = makeTubeGeometry(
      [
        [0.02, 1.45, 0.01],
        [0.19, 1.44, 0.0],
        [0.27, 1.18, 0.0],
        [0.31, 0.92, 0.02],
      ],
      0.007,
    );

    // Digestive curves
    const esophagus = makeTubeGeometry(
      [
        [0, 1.58, -0.01],
        [0, 1.38, -0.01],
        [0.03, 1.19, 0.03],
      ],
      0.011,
    );
    const stomach = makeTubeGeometry(
      [
        [0.03, 1.19, 0.03],
        [0.08, 1.12, 0.05],
        [0.06, 1.05, 0.05],
        [-0.01, 1.07, 0.04],
      ],
      0.032,
      28,
    );
    const smallIntestine = makeTubeGeometry(
      [
        [-0.01, 1.06, 0.04],
        [-0.06, 1.01, 0.05],
        [0.06, 0.98, 0.055],
        [-0.05, 0.94, 0.05],
        [0.05, 0.91, 0.05],
        [-0.02, 0.87, 0.04],
      ],
      0.016,
      54,
    );
    const colon = makeTubeGeometry(
      [
        [-0.09, 0.88, 0.03],
        [-0.09, 1.03, 0.03],
        [0.0, 1.05, 0.04],
        [0.09, 1.02, 0.03],
        [0.09, 0.87, 0.02],
        [0.01, 0.83, 0.0],
      ],
      0.02,
      44,
    );

    // Nervous system pathways
    const spinalCord = makeTubeGeometry(
      [
        [0, 1.7, -0.04],
        [0, 1.45, -0.06],
        [0, 1.18, -0.05],
        [0, 0.94, -0.04],
      ],
      0.01,
    );
    const sciaticLeft = makeTubeGeometry(
      [
        [0, 0.96, -0.04],
        [-0.09, 0.86, -0.03],
        [-0.11, 0.5, -0.02],
        [-0.11, 0.15, -0.02],
      ],
      0.0055,
    );
    const sciaticRight = makeTubeGeometry(
      [
        [0, 0.96, -0.04],
        [0.09, 0.86, -0.03],
        [0.11, 0.5, -0.02],
        [0.11, 0.15, -0.02],
      ],
      0.0055,
    );
    const brachialLeft = makeTubeGeometry(
      [
        [0, 1.48, -0.05],
        [-0.18, 1.44, -0.02],
        [-0.28, 1.18, 0.0],
        [-0.31, 0.9, 0.02],
      ],
      0.005,
    );
    const brachialRight = makeTubeGeometry(
      [
        [0, 1.48, -0.05],
        [0.18, 1.44, -0.02],
        [0.28, 1.18, 0.0],
        [0.31, 0.9, 0.02],
      ],
      0.005,
    );

    return {
      aorta,
      carotidLeft,
      carotidRight,
      femoralLeft,
      femoralRight,
      armVesselsLeft,
      armVesselsRight,
      esophagus,
      stomach,
      smallIntestine,
      colon,
      spinalCord,
      sciaticLeft,
      sciaticRight,
      brachialLeft,
      brachialRight,
    };
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    // Heartbeat cadence (slightly faster if cardiovascular strain is elevated)
    const cardioScore = systems?.cardiovascular?.vitalityIndex ?? 75;
    const beatHz = cardioScore < 65 ? 1.45 : 1.1;
    if (heartRef.current) {
      const pulse = 1 + Math.pow(Math.max(0, Math.sin(t * Math.PI * beatHz * 2)), 6) * 0.11;
      heartRef.current.scale.setScalar(pulse);
    }

    // Breathing rhythm
    const respScore = systems?.respiratory?.vitalityIndex ?? 75;
    const breathSpeed = respScore < 65 ? 2.1 : 1.45;
    if (lungsRef.current) {
      const expand = 1 + Math.sin(t * breathSpeed) * 0.045;
      lungsRef.current.scale.set(expand, 1 + Math.sin(t * breathSpeed) * 0.025, expand);
    }

    // Neural signal shimmer
    if (brainPulseRef.current) {
      brainPulseRef.current.rotation.y = Math.sin(t * 0.4) * 0.03;
    }

    // Holographic scan plane sweeping vertically
    if (scanRingRef.current) {
      const y = ((t * 0.35) % 1.9) + 0.04;
      scanRingRef.current.position.y = y;
    }
  });

  const getOpacity = (id: BodySystemId, baseOpacity = 0.9) => {
    if (!selectedSystem) return baseOpacity;
    if (selectedSystem === id) return 1;
    return isolateSelected ? 0.07 : 0.2;
  };

  const getEmissiveIntensity = (id: BodySystemId, defaultVal = 0.45) => {
    const score = systems?.[id]?.vitalityIndex ?? 75;
    const boost = selectedSystem === id ? 0.45 : 0;
    const strainBoost = score < 65 ? 0.25 : 0;
    return defaultVal + boost + strainBoost;
  };

  const getColor = (id: BodySystemId, healthyHex: string, strainedHex = '#FF3B5C') => {
    const score = systems?.[id]?.vitalityIndex ?? 75;
    if (score < 60) return strainedHex;
    return healthyHex;
  };

  const handleClick = (id: BodySystemId) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelectSystem(id);
  };

  const shellOpacity = selectedSystem ? 0.1 : 0.15;

  return (
    <group position={[0, -0.95, 0]}>
      {/* Holographic Scanner Ring */}
      <mesh ref={scanRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 1.0, 0]}>
        <ringGeometry args={[0.38, 0.41, 48]} />
        <meshBasicMaterial color="#00D4FF" transparent opacity={0.28} side={THREE.DoubleSide} />
      </mesh>

      {/* Outer Translucent Dermal / Body Silhouette */}
      <group>
        {/* Head */}
        <mesh position={[0, 1.78, 0]}>
          <sphereGeometry args={[0.11, 24, 24]} />
          <meshPhysicalMaterial color="#38BDF8" transparent opacity={shellOpacity} roughness={0.2} metalness={0.1} depthWrite={false} />
        </mesh>
        {/* Neck */}
        <mesh position={[0, 1.62, 0]}>
          <cylinderGeometry args={[0.048, 0.058, 0.14, 18]} />
          <meshPhysicalMaterial color="#38BDF8" transparent opacity={shellOpacity} depthWrite={false} />
        </mesh>
        {/* Upper Torso / Ribcage Shell */}
        <mesh position={[0, 1.34, 0]} scale={[1.15, 1, 0.72]}>
          <cylinderGeometry args={[0.175, 0.145, 0.42, 24]} />
          <meshPhysicalMaterial color="#38BDF8" transparent opacity={shellOpacity} depthWrite={false} />
        </mesh>
        {/* Abdomen & Pelvis Shell */}
        <mesh position={[0, 0.99, 0]} scale={[1.08, 1, 0.7]}>
          <cylinderGeometry args={[0.142, 0.155, 0.3, 24]} />
          <meshPhysicalMaterial color="#38BDF8" transparent opacity={shellOpacity} depthWrite={false} />
        </mesh>
        {/* Left & Right Arms Shell */}
        {[-1, 1].map((side) => (
          <group key={`arm-shell-${side}`}>
            <mesh position={[side * 0.24, 1.32, 0]} rotation={[0, 0, side * -0.16]}>
              <capsuleGeometry args={[0.046, 0.25, 10, 16]} />
              <meshPhysicalMaterial color="#38BDF8" transparent opacity={shellOpacity} depthWrite={false} />
            </mesh>
            <mesh position={[side * 0.295, 1.0, 0.02]} rotation={[0.08, 0, side * -0.06]}>
              <capsuleGeometry args={[0.038, 0.25, 10, 16]} />
              <meshPhysicalMaterial color="#38BDF8" transparent opacity={shellOpacity} depthWrite={false} />
            </mesh>
          </group>
        ))}
        {/* Left & Right Legs Shell */}
        {[-1, 1].map((side) => (
          <group key={`leg-shell-${side}`}>
            <mesh position={[side * 0.105, 0.63, 0]} rotation={[0, 0, side * 0.03]}>
              <capsuleGeometry args={[0.072, 0.36, 12, 18]} />
              <meshPhysicalMaterial color="#38BDF8" transparent opacity={shellOpacity} depthWrite={false} />
            </mesh>
            <mesh position={[side * 0.112, 0.23, -0.01]}>
              <capsuleGeometry args={[0.052, 0.34, 12, 18]} />
              <meshPhysicalMaterial color="#38BDF8" transparent opacity={shellOpacity} depthWrite={false} />
            </mesh>
          </group>
        ))}
      </group>

      {/* 1. SKELETAL SYSTEM */}
      <group onClick={handleClick('skeletal')}>
        {/* Skull & Jaw */}
        <mesh position={[0, 1.79, 0]}>
          <sphereGeometry args={[0.086, 20, 20]} />
          <meshStandardMaterial
            color={getColor('skeletal', '#CBD5E1', '#FCA5A5')}
            emissive={selectedSystem === 'skeletal' ? '#38BDF8' : '#1E293B'}
            emissiveIntensity={getEmissiveIntensity('skeletal', 0.25)}
            transparent
            opacity={getOpacity('skeletal', 0.72)}
            roughness={0.45}
          />
        </mesh>
        {/* Segmented Spine (14 vertebrae) */}
        {Array.from({ length: 14 }).map((_, i) => (
          <mesh key={`vert-${i}`} position={[0, 1.62 - i * 0.048, -0.055]}>
            <cylinderGeometry args={[0.022, 0.024, 0.032, 12]} />
            <meshStandardMaterial
              color={getColor('skeletal', '#E2E8F0', '#FB7185')}
              emissive={selectedSystem === 'skeletal' ? '#00D4FF' : '#0F172A'}
              emissiveIntensity={getEmissiveIntensity('skeletal', 0.3)}
              transparent
              opacity={getOpacity('skeletal', 0.85)}
            />
          </mesh>
        ))}
        {/* Ribcage (6 bilateral rib arcs) */}
        {Array.from({ length: 6 }).map((_, i) => {
          const y = 1.46 - i * 0.045;
          const radius = 0.125 + Math.sin((i / 5) * Math.PI) * 0.028;
          return (
            <mesh key={`rib-${i}`} position={[0, y, 0.0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.15, 0.72, 1]}>
              <torusGeometry args={[radius, 0.007, 8, 24]} />
              <meshStandardMaterial
                color={getColor('skeletal', '#CBD5E1', '#FDA4AF')}
                transparent
                opacity={getOpacity('skeletal', 0.65)}
              />
            </mesh>
          );
        })}
        {/* Pelvis Ring */}
        <mesh position={[0, 0.91, 0]} rotation={[Math.PI / 2.2, 0, 0]} scale={[1.25, 0.75, 1]}>
          <torusGeometry args={[0.105, 0.022, 10, 24]} />
          <meshStandardMaterial
            color={getColor('skeletal', '#E2E8F0', '#FB7185')}
            transparent
            opacity={getOpacity('skeletal', 0.75)}
          />
        </mesh>
        {/* Femurs & Tibiae */}
        {[-1, 1].map((side) => (
          <group key={`leg-bones-${side}`}>
            <mesh position={[side * 0.105, 0.63, 0]}>
              <cylinderGeometry args={[0.017, 0.014, 0.42, 10]} />
              <meshStandardMaterial color="#E2E8F0" transparent opacity={getOpacity('skeletal', 0.7)} />
            </mesh>
            <mesh position={[side * 0.11, 0.24, 0]}>
              <cylinderGeometry args={[0.014, 0.011, 0.39, 10]} />
              <meshStandardMaterial color="#E2E8F0" transparent opacity={getOpacity('skeletal', 0.7)} />
            </mesh>
          </group>
        ))}
      </group>

      {/* 2. MUSCULAR SYSTEM */}
      <group onClick={handleClick('muscular')}>
        {/* Bilateral Pectorals */}
        {[-1, 1].map((side) => (
          <mesh key={`pec-${side}`} position={[side * 0.075, 1.4, 0.08]} scale={[1.1, 0.85, 0.5]}>
            <sphereGeometry args={[0.068, 16, 16]} />
            <meshStandardMaterial
              color={getColor('muscular', '#E11D48', '#F97316')}
              emissive="#881337"
              emissiveIntensity={getEmissiveIntensity('muscular', 0.25)}
              transparent
              opacity={getOpacity('muscular', 0.45)}
            />
          </mesh>
        ))}
        {/* Deltoids & Quadriceps */}
        {[-1, 1].map((side) => (
          <group key={`musc-${side}`}>
            <mesh position={[side * 0.2, 1.44, 0]} scale={[0.9, 1.1, 0.9]}>
              <sphereGeometry args={[0.055, 14, 14]} />
              <meshStandardMaterial
                color={getColor('muscular', '#F43F5E', '#FB923C')}
                transparent
                opacity={getOpacity('muscular', 0.48)}
              />
            </mesh>
            <mesh position={[side * 0.105, 0.64, 0.018]} scale={[0.85, 1.3, 0.85]}>
              <capsuleGeometry args={[0.052, 0.24, 10, 14]} />
              <meshStandardMaterial
                color={getColor('muscular', '#E11D48', '#F97316')}
                emissive="#9F1239"
                emissiveIntensity={getEmissiveIntensity('muscular', 0.2)}
                transparent
                opacity={getOpacity('muscular', 0.42)}
              />
            </mesh>
          </group>
        ))}
        {/* Rectus Abdominis (6-pack blocks) */}
        {[0, 1, 2].map((row) =>
          [-1, 1].map((side) => (
            <mesh key={`abs-${row}-${side}`} position={[side * 0.036, 1.18 - row * 0.065, 0.088]} scale={[1, 1.2, 0.45]}>
              <sphereGeometry args={[0.028, 12, 12]} />
              <meshStandardMaterial
                color={getColor('muscular', '#F43F5E', '#FB923C')}
                transparent
                opacity={getOpacity('muscular', 0.42)}
              />
            </mesh>
          )),
        )}
      </group>

      {/* 3. RESPIRATORY SYSTEM */}
      <group ref={lungsRef} position={[0, 1.36, 0.01]} onClick={handleClick('respiratory')}>
        {/* Trachea */}
        <mesh position={[0, 0.19, 0.01]}>
          <cylinderGeometry args={[0.016, 0.018, 0.18, 14]} />
          <meshStandardMaterial
            color="#38BDF8"
            emissive="#0284C7"
            emissiveIntensity={getEmissiveIntensity('respiratory', 0.45)}
            transparent
            opacity={getOpacity('respiratory', 0.85)}
          />
        </mesh>
        {/* Left & Right Lungs */}
        {[-1, 1].map((side) => (
          <mesh key={`lung-${side}`} position={[side * 0.082, 0.01, 0.01]} rotation={[0, 0, side * -0.1]} scale={[0.85, 1.35, 0.78]}>
            <sphereGeometry args={[0.078, 20, 20]} />
            <meshPhysicalMaterial
              color={getColor('respiratory', '#00D4FF', '#FB7185')}
              emissive={getColor('respiratory', '#0284C7', '#E11D48')}
              emissiveIntensity={getEmissiveIntensity('respiratory', 0.45)}
              transparent
              opacity={getOpacity('respiratory', 0.75)}
              roughness={0.25}
            />
          </mesh>
        ))}
      </group>

      {/* 4. CARDIOVASCULAR SYSTEM */}
      <group onClick={handleClick('cardiovascular')}>
        {/* Beating Heart */}
        <group ref={heartRef} position={[0.025, 1.33, 0.04]}>
          <mesh scale={[0.92, 1.15, 0.85]} rotation={[0.15, 0, -0.25]}>
            <sphereGeometry args={[0.044, 20, 20]} />
            <meshStandardMaterial
              color="#FF3B5C"
              emissive="#E11D48"
              emissiveIntensity={getEmissiveIntensity('cardiovascular', 0.85)}
              transparent
              opacity={getOpacity('cardiovascular', 0.96)}
              roughness={0.2}
            />
          </mesh>
        </group>

        {/* Arterial Network */}
        {[
          geometries.aorta,
          geometries.carotidLeft,
          geometries.carotidRight,
          geometries.femoralLeft,
          geometries.femoralRight,
          geometries.armVesselsLeft,
          geometries.armVesselsRight,
        ].map((geom, idx) => (
          <mesh key={`artery-${idx}`} geometry={geom}>
            <meshStandardMaterial
              color={idx % 2 === 0 ? '#FF3B5C' : '#00D4FF'}
              emissive={idx % 2 === 0 ? '#E11D48' : '#0284C7'}
              emissiveIntensity={getEmissiveIntensity('cardiovascular', 0.6)}
              transparent
              opacity={getOpacity('cardiovascular', 0.88)}
            />
          </mesh>
        ))}
      </group>

      {/* 5. DIGESTIVE SYSTEM */}
      <group onClick={handleClick('digestive')}>
        <mesh geometry={geometries.esophagus}>
          <meshStandardMaterial
            color="#2DD4BF"
            emissive="#0D9488"
            emissiveIntensity={getEmissiveIntensity('digestive', 0.35)}
            transparent
            opacity={getOpacity('digestive', 0.78)}
          />
        </mesh>
        {/* Liver (upper right quadrant of body = negative X in viewer facing front) */}
        <mesh position={[-0.065, 1.14, 0.045]} rotation={[0, 0, 0.25]} scale={[1.35, 0.72, 0.7]}>
          <sphereGeometry args={[0.046, 16, 16]} />
          <meshStandardMaterial
            color={getColor('digestive', '#0EA5E9', '#F59E0B')}
            emissive="#0369A1"
            emissiveIntensity={getEmissiveIntensity('digestive', 0.4)}
            transparent
            opacity={getOpacity('digestive', 0.82)}
          />
        </mesh>
        {/* Stomach */}
        <mesh geometry={geometries.stomach}>
          <meshStandardMaterial
            color={getColor('digestive', '#38BDF8', '#FB7185')}
            emissive="#0284C7"
            emissiveIntensity={getEmissiveIntensity('digestive', 0.45)}
            transparent
            opacity={getOpacity('digestive', 0.86)}
          />
        </mesh>
        {/* Small Intestine & Colon */}
        <mesh geometry={geometries.smallIntestine}>
          <meshStandardMaterial
            color="#2DD4BF"
            emissive="#0F766E"
            emissiveIntensity={getEmissiveIntensity('digestive', 0.4)}
            transparent
            opacity={getOpacity('digestive', 0.84)}
          />
        </mesh>
        <mesh geometry={geometries.colon}>
          <meshStandardMaterial
            color="#0EA5E9"
            emissive="#0369A1"
            emissiveIntensity={getEmissiveIntensity('digestive', 0.35)}
            transparent
            opacity={getOpacity('digestive', 0.78)}
          />
        </mesh>
      </group>

      {/* 6. NERVOUS SYSTEM */}
      <group ref={brainPulseRef} onClick={handleClick('nervous')}>
        {/* Left & Right Cerebral Hemispheres */}
        {[-1, 1].map((side) => (
          <mesh key={`brain-${side}`} position={[side * 0.032, 1.805, 0.0]} scale={[0.85, 0.92, 1.15]}>
            <sphereGeometry args={[0.056, 20, 20]} />
            <meshStandardMaterial
              color={getColor('nervous', '#22D3EE', '#F43F5E')}
              emissive={getColor('nervous', '#06B6D4', '#E11D48')}
              emissiveIntensity={getEmissiveIntensity('nervous', 0.85)}
              transparent
              opacity={getOpacity('nervous', 0.94)}
            />
          </mesh>
        ))}
        {/* Spinal Cord & Peripheral Nerve Branches */}
        {[
          geometries.spinalCord,
          geometries.sciaticLeft,
          geometries.sciaticRight,
          geometries.brachialLeft,
          geometries.brachialRight,
        ].map((geom, idx) => (
          <mesh key={`nerve-${idx}`} geometry={geom}>
            <meshStandardMaterial
              color={getColor('nervous', '#67E8F9', '#FB7185')}
              emissive={getColor('nervous', '#22D3EE', '#E11D48')}
              emissiveIntensity={getEmissiveIntensity('nervous', 0.75)}
              transparent
              opacity={getOpacity('nervous', 0.9)}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
};
