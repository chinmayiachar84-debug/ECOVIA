import type { BodySystemId } from '@shared/types';

export interface SystemMetadata {
  id: BodySystemId;
  shortName: string;
  fullName: string;
  accentHex: string;
  secondaryHex: string;
  cameraTarget: [number, number, number];
  cameraPosition: [number, number, number];
  anatomicalFocus: string;
  physiologicalRole: string;
  keyHabitInputs: string[];
}

export const BODY_SYSTEMS_META: Record<BodySystemId, SystemMetadata> = {
  cardiovascular: {
    id: 'cardiovascular',
    shortName: 'Cardiovascular',
    fullName: 'Cardiovascular System',
    accentHex: '#FF3B5C',
    secondaryHex: '#00D4FF',
    cameraTarget: [0, 1.32, 0.05],
    cameraPosition: [0.3, 1.4, 2.05],
    anatomicalFocus: 'Heart, Aortic Arch, Arterial & Venous Tree',
    physiologicalRole:
      'Regulates cardiac output, blood pressure dipping, plasma volume distribution, and nutrient/oxygen delivery.',
    keyHabitInputs: ['Hydration (ml)', 'Aerobic Movement', 'Sleep Duration', 'Allostatic Stress'],
  },
  respiratory: {
    id: 'respiratory',
    shortName: 'Respiratory',
    fullName: 'Respiratory System',
    accentHex: '#00D4FF',
    secondaryHex: '#38BDF8',
    cameraTarget: [0, 1.38, 0.02],
    cameraPosition: [-0.25, 1.48, 2.05],
    anatomicalFocus: 'Trachea, Bronchial Tree, Left & Right Lungs',
    physiologicalRole:
      'Drives alveolar O₂/CO₂ gas exchange, acid-base buffering, and vagal-diaphragmatic autonomic coupling.',
    keyHabitInputs: ['Exercise Intensity', 'Stress Breathing Pattern', 'Sedentary Posture'],
  },
  muscular: {
    id: 'muscular',
    shortName: 'Muscular',
    fullName: 'Muscular System',
    accentHex: '#F43F5E',
    secondaryHex: '#FB7185',
    cameraTarget: [0, 1.05, 0],
    cameraPosition: [0.6, 1.25, 2.65],
    anatomicalFocus: 'Pectorals, Core, Deltoids, Quadriceps & Posterior Chain',
    physiologicalRole:
      'Acts as the primary glucose sink, thermogenic engine, and contractile force generator.',
    keyHabitInputs: ['Resistance & Cardio Load', 'Protein Intake', 'Slow-Wave Sleep Repair'],
  },
  skeletal: {
    id: 'skeletal',
    shortName: 'Skeletal',
    fullName: 'Skeletal System',
    accentHex: '#E2E8F0',
    secondaryHex: '#38BDF8',
    cameraTarget: [0, 1.1, 0],
    cameraPosition: [-0.65, 1.3, 2.7],
    anatomicalFocus: 'Cranium, Cervical-Lumbar Spine, Ribcage, Pelvis & Femurs',
    physiologicalRole:
      'Provides structural leverage, spinal disc shock absorption, and load-responsive mineral remodeling.',
    keyHabitInputs: ['Sedentary Hours', 'Weight-Bearing Steps', 'Strength Loading'],
  },
  digestive: {
    id: 'digestive',
    shortName: 'Digestive',
    fullName: 'Digestive System',
    accentHex: '#38BDF8',
    secondaryHex: '#2DD4BF',
    cameraTarget: [0, 1.02, 0.06],
    cameraPosition: [0.22, 1.08, 1.95],
    anatomicalFocus: 'Esophagus, Stomach, Hepatic Complex & Intestinal Tract',
    physiologicalRole:
      'Coordinates enzymatic breakdown, glycemic pacing, microbiome fermentation, and gut-brain vagal signaling.',
    keyHabitInputs: ['Meal Nutrient Quality', 'Fiber & Sugar Load', 'Pre-Sleep Fasting Gap', 'Hydration'],
  },
  nervous: {
    id: 'nervous',
    shortName: 'Nervous',
    fullName: 'Nervous System',
    accentHex: '#22D3EE',
    secondaryHex: '#A78BFA',
    cameraTarget: [0, 1.78, 0.02],
    cameraPosition: [0.35, 1.88, 1.85],
    anatomicalFocus: 'Cerebral Cortex, Brainstem, Spinal Cord & Peripheral Nerves',
    physiologicalRole:
      'Orchestrates sympathetic fight-or-flight vs parasympathetic recovery, circadian rhythms, and cognitive focus.',
    keyHabitInputs: ['Sleep Duration & Regularity', 'Self-Reported Stress', 'Cognitive Load', 'Caffeine'],
  },
};

export const BODY_SYSTEM_ORDER: BodySystemId[] = [
  'cardiovascular',
  'respiratory',
  'muscular',
  'skeletal',
  'digestive',
  'nervous',
];
