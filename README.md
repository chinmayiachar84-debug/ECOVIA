<<<<<<< HEAD
# BODYVERSE AI — Your Intelligent Human Digital Twin

BODYVERSE AI is a full-stack lifestyle-to-biology Digital Twin web application that connects everyday habits (nutrition, hydration, sleep, physical activity, sedentary time, and self-reported stress) to six interconnected physiological systems through a 6-agent AI orchestration pipeline and an interactive 3D human anatomy interface.

## Core Capabilities
1. **Interactive 3D Human Anatomy (Three.js / React Three Fiber)**: Selectable & zoomable 6-system anatomical digital twin (`cardiovascular`, `respiratory`, `muscular`, `skeletal`, `digestive`, `nervous`) with beating heart & breathing lung animations, isolate mode, and system strain indicators.
2. **Lifestyle Tracking & Relational Persistence**: Use the quick daily check-in for sleep, water, movement, meal balance, stress and mood. Optional advanced fields are available when the user wants more detail. Backed by PostgreSQL/Supabase (`DATABASE_URL`) or zero-config local SQLite (`node:sqlite` using the same relational schema).
3. **6-Agent AI Orchestration Pipeline (Gemini API + Simulation Fallback)**:
   - Stage 1 (Parallel): `NutritionAgent`, `SleepRecoveryAgent`, `ActivityAgent`, `StressCognitiveAgent`
   - Stage 2 (Cross-System Reasoning): `PhysiologicalAnalysisAgent`
   - Stage 3 (Synthesis): `CentralOrchestratorAgent`
4. **Lifestyle-to-Biology Causal Engine**: Displays illustrative, rule-based associations—not proof of individual causation.
5. **AI What-If Simulator**: Interactive 7, 14, and 30-day rule-based score trajectories using Recharts. The curve weights are not clinically validated or individualized forecasts.
6. **Personalized Daily & Weekly AI Reports + PDF Export**: Generates data summaries and habit-tracking suggestions with one-click PDF export (`jsPDF`).

## Quick Start
```bash
npm install
# PowerShell: Copy-Item .env.example .env
# Add GEMINI_API_KEY and optional DATABASE_URL to .env (or server/.env)
npm run dev
```

- Frontend Dev Server: `http://localhost:5173`
- Backend Express API: `http://localhost:3001`

### Production Build
```bash
npm run build
npm start
```

> **Non-Diagnostic Guardrail:** BODYVERSE AI provides educational lifestyle-to-physiology estimates and simulations. It clearly distinguishes user-logged inputs, estimates, simulations, and demo baselines, and never diagnoses medical conditions or claims direct internal organ measurement.

> **Model limitations:** Vitality scores, causal pathway weights, and simulator trajectories are unvalidated heuristics based on entered values. They are not clinical measurements, validated physiological predictions, or medical advice.

## Verification
```bash
npm test
npm run typecheck
npm run build
```

The live Gemini test makes real API requests (a connectivity check and a complete six-agent run) and never substitutes deterministic output:
```bash
npm run test:gemini-live
```

Set `GEMINI_API_KEY` in `server/.env` or the project-root `.env` before running the live test. The API key must remain server-side.
=======
# ECOVIA
>>>>>>> 05e433ea5ed57c861b0e3374d06500209e523e1b
