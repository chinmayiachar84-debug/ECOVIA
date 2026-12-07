import React, { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { Eye, Layers, RotateCcw, RotateCw } from 'lucide-react';
import type { BodySystemId, SystemStateEstimate } from '@shared/types';
import { BODY_SYSTEM_ORDER, BODY_SYSTEMS_META } from '../../data/anatomyMetadata';
import { HumanAnatomyModel } from './HumanAnatomyModel';

interface HumanTwinCanvasProps {
  selectedSystem: BodySystemId | null;
  onSelectSystem: (system: BodySystemId | null) => void;
  systems?: Record<BodySystemId, SystemStateEstimate>;
}

const DEFAULT_CAMERA_POS: [number, number, number] = [0.45, 0.32, 2.75];
const DEFAULT_TARGET: [number, number, number] = [0, 0.1, 0];

const CameraRig: React.FC<{
  selectedSystem: BodySystemId | null;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
}> = ({ selectedSystem, controlsRef }) => {
  const { camera } = useThree();
  const desiredPos = useRef(new THREE.Vector3(...DEFAULT_CAMERA_POS));
  const desiredTarget = useRef(new THREE.Vector3(...DEFAULT_TARGET));
  const transitionActive = useRef(false);

  useEffect(() => {
    if (selectedSystem) {
      const meta = BODY_SYSTEMS_META[selectedSystem];
      // Offset Y by -0.95 to match model root group offset
      desiredPos.current.set(
        meta.cameraPosition[0],
        meta.cameraPosition[1] - 0.95,
        meta.cameraPosition[2],
      );
      desiredTarget.current.set(
        meta.cameraTarget[0],
        meta.cameraTarget[1] - 0.95,
        meta.cameraTarget[2],
      );
    } else {
      desiredPos.current.set(...DEFAULT_CAMERA_POS);
      desiredTarget.current.set(...DEFAULT_TARGET);
    }
    transitionActive.current = true;
  }, [selectedSystem]);

  useFrame((_, delta) => {
    if (!transitionActive.current) return;
    const step = Math.min(1, delta * 4.5);
    camera.position.lerp(desiredPos.current, step);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(desiredTarget.current, step);
      controlsRef.current.update();
    }
    if (camera.position.distanceTo(desiredPos.current) < 0.02) {
      transitionActive.current = false;
    }
  });

  return null;
};

export const HumanTwinCanvas: React.FC<HumanTwinCanvasProps> = ({
  selectedSystem,
  onSelectSystem,
  systems,
}) => {
  const [isolateSelected, setIsolateSelected] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  return (
    <div className="glass-panel relative flex h-[480px] flex-col overflow-hidden rounded-2xl lg:h-[580px]">
      {/* Top HUD Overlay */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-center justify-between gap-2 p-3.5">
        <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-sky-500/25 bg-[#050A14]/80 px-3 py-1.5 backdrop-blur-md">
          <span className="h-2 w-2 animate-pulse rounded-full bg-[#00D4FF]" />
          <span className="font-mono text-[11px] uppercase tracking-wider text-sky-200">
            3D Bio-Twin · {selectedSystem ? BODY_SYSTEMS_META[selectedSystem].fullName : 'All 6 Systems Layered'}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            onClick={() => setIsolateSelected((v) => !v)}
            disabled={!selectedSystem}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium backdrop-blur-md transition ${
              isolateSelected && selectedSystem
                ? 'border-[#00D4FF]/50 bg-[#00D4FF]/20 text-white'
                : 'border-sky-500/20 bg-[#050A14]/80 text-slate-300 hover:border-sky-400/40 disabled:opacity-40'
            }`}
            title="Isolate selected physiological system"
          >
            {isolateSelected ? <Eye className="h-3.5 w-3.5" /> : <Layers className="h-3.5 w-3.5" />}
            Isolate
          </button>

          <button
            onClick={() => setAutoRotate((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium backdrop-blur-md transition ${
              autoRotate
                ? 'border-[#00D4FF]/40 bg-[#00D4FF]/15 text-sky-200'
                : 'border-sky-500/20 bg-[#050A14]/80 text-slate-300'
            }`}
            title="Toggle turntable rotation"
          >
            <RotateCw className="h-3.5 w-3.5" />
            Spin
          </button>

          <button
            onClick={() => {
              onSelectSystem(null);
              setIsolateSelected(false);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-sky-500/20 bg-[#050A14]/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 backdrop-blur-md hover:border-sky-400/40 hover:text-white"
            title="Reset full body view"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Full Body
          </button>
        </div>
      </div>

      {/* Three.js Canvas */}
      <div className="h-full w-full">
        <Canvas
          camera={{ position: DEFAULT_CAMERA_POS, fov: 42 }}
          dpr={[1, 2]}
          onPointerMissed={() => onSelectSystem(null)}
        >
          <color attach="background" args={['#040914']} />
          <fog attach="fog" args={['#040914', 4.5, 9]} />

          <ambientLight intensity={0.65} />
          <directionalLight position={[3, 4, 4]} intensity={1.3} color="#E0F2FE" />
          <pointLight position={[-2.5, 1.5, 2]} intensity={1.1} color="#00D4FF" />
          <pointLight position={[2, -0.5, -2]} intensity={0.75} color="#FF3B5C" />

          {/* Holographic Floor Platform */}
          <group position={[0, -0.96, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.52, 0.54, 64]} />
              <meshBasicMaterial color="#00D4FF" transparent opacity={0.45} side={THREE.DoubleSide} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.72, 0.73, 64]} />
              <meshBasicMaterial color="#38BDF8" transparent opacity={0.2} side={THREE.DoubleSide} />
            </mesh>
            <gridHelper args={[3.2, 16, '#0E7490', '#0B1E38']} />
          </group>

          <HumanAnatomyModel
            selectedSystem={selectedSystem}
            onSelectSystem={(sys) => onSelectSystem(sys)}
            isolateSelected={isolateSelected}
            systems={systems}
          />

          <OrbitControls
            ref={controlsRef}
            enablePan={false}
            minDistance={1.1}
            maxDistance={4.2}
            minPolarAngle={0.4}
            maxPolarAngle={Math.PI * 0.65}
            autoRotate={autoRotate && !selectedSystem}
            autoRotateSpeed={0.9}
          />
          <CameraRig selectedSystem={selectedSystem} controlsRef={controlsRef} />
        </Canvas>
      </div>

      {/* Bottom Interactive System Selector Strip */}
      <div className="absolute inset-x-0 bottom-0 z-10 border-t border-sky-500/15 bg-[#040914]/85 p-2.5 backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {BODY_SYSTEM_ORDER.map((id) => {
            const meta = BODY_SYSTEMS_META[id];
            const score = systems?.[id]?.vitalityIndex;
            const active = selectedSystem === id;
            const strained = typeof score === 'number' && score < 65;

            return (
              <button
                key={id}
                onClick={() => onSelectSystem(active ? null : id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition ${
                  active
                    ? 'border-[#00D4FF] bg-[#00D4FF]/20 text-white shadow-glow-blue'
                    : 'border-sky-500/20 bg-slate-900/70 text-slate-300 hover:border-sky-400/40 hover:text-white'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: strained ? '#FF3B5C' : meta.accentHex }}
                />
                <span>{meta.shortName}</span>
                {typeof score === 'number' && (
                  <span
                    className={`font-mono text-[10px] ${
                      strained ? 'text-rose-400' : 'text-sky-300'
                    }`}
                  >
                    {score}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
