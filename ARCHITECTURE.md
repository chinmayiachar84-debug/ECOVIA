# BODYVERSE AI — System Architecture

## Vision & Scientific Guardrails
BODYVERSE AI is a personal Lifestyle-to-Biology Digital Twin platform. Rather than displaying isolated step or calorie counters, it models **cause-and-effect relationships** between daily lifestyle habits (nutrition, hydration, sleep, physical activity, sedentary time, and self-reported stress) and six interconnected physiological systems:

1. **Cardiovascular** (vascular tone, autonomic cardiac load, hydration-plasma volume dynamics)
2. **Respiratory** (ventilatory demand, aerobic oxygen delivery efficiency, diaphragmatic mechanics under stress)
3. **Muscular** (glycogen replenishment, protein synthesis recovery window, neuromuscular fatigue)
4. **Skeletal** (mechanical loading stimulus, posture/sedentary spinal compression, mineral/recovery support)
5. **Digestive** (gastric motility, circadian meal timing, glycemic stability, hydration-mediated transit)
6. **Nervous** (sympathetic/parasympathetic autonomic balance, cognitive load, restorative sleep architecture)

**Measurement Integrity:** Every metric in the UI and API carries an explicit provenance classification (`measured` / `user_logged`, `estimated`, `simulated`, or `demo_baseline`) and never claims clinical diagnosis or direct internal organ sensing.

## Project Structure
- `shared/types.ts` — Shared TypeScript contracts across frontend, backend, database, and AI agents.
- `server/index.ts` — Express API server + production static SPA serving.
- `server/db/schema.sql` — PostgreSQL / Supabase relational schema (`lifestyle_entries`, `twin_analyses`, `ai_reports`, `simulation_runs`).
- `server/db/repository.ts` — Dual-driver repository supporting PostgreSQL/Supabase (`pg` via `DATABASE_URL`) and zero-config local relational SQLite (`node:sqlite`) when `DATABASE_URL` is absent.
- `server/agents/` — 3-stage Multi-Agent DAG Pipeline:
  - **Stage 1 (Parallel Domain Agents):** `NutritionAgent`, `SleepRecoveryAgent`, `ActivityAgent`, `StressCognitiveAgent`
  - **Stage 2 (Cross-System Reasoning):** `PhysiologicalAnalysisAgent` (ingests all 4 Stage-1 structured payloads to infer multi-system biological pathways)
  - **Stage 3 (Synthesis):** `CentralOrchestratorAgent` (reconciles synergies/conflicts, updates all 6 digital twin system estimates, builds causal links and priority actions)
- `src/components/three/` — Interactive React Three Fiber / Three.js 3D Human Digital Twin with selectable anatomical layers, animated heart/lungs/neural pulses, and camera focus transitions.
- `src/components/dashboard/` — Smart Dashboard, System Inspector, and Cause-and-Effect Physiological Causal Explorer.
- `src/components/simulator/` — AI What-If Simulator with Recharts multi-day system trajectory projections.
- `src/components/reports/` — Daily & Weekly Personalized AI Reports + structured client-side PDF export (`jsPDF`).
