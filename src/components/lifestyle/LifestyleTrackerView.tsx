import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, Info, Sparkles } from 'lucide-react';
import type {
  CreateLifestyleEntryInput,
  ExerciseIntensity,
  ExerciseType,
} from '@shared/types';

interface LifestyleTrackerViewProps {
  onSubmitEntry: (input: CreateLifestyleEntryInput) => Promise<void>;
  submitting: boolean;
}

function todayIso(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

const inputClass =
  'mt-2 w-full rounded-xl border border-slate-600 bg-slate-950 px-4 py-3 text-base font-semibold text-white outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20';
const labelClass = 'block text-sm font-semibold text-slate-100';

function Field({
  label,
  helper,
  children,
}: {
  label: string;
  helper?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block min-w-0">
      <span className={labelClass}>{label}</span>
      {children}
      {helper && <span className="mt-1.5 block text-xs leading-relaxed text-slate-400">{helper}</span>}
    </label>
  );
}

function QuickChoice({
  value,
  selected,
  onClick,
}: {
  value: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`min-h-11 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
        selected
          ? 'border-cyan-300 bg-cyan-400/15 text-cyan-100 ring-1 ring-cyan-300/30'
          : 'border-slate-600 bg-slate-950/70 text-slate-300 hover:border-slate-400'
      }`}
    >
      {value}
    </button>
  );
}

export const LifestyleTrackerView: React.FC<LifestyleTrackerViewProps> = ({
  onSubmitEntry,
  submitting,
}) => {
  const [date, setDate] = useState(todayIso());
  const [sleepHours, setSleepHours] = useState(7);
  const [waterLitres, setWaterLitres] = useState(2);
  const [exerciseMinutes, setExerciseMinutes] = useState(20);
  const [nutritionQualityScore, setNutritionQualityScore] = useState(70);
  const [stressLevel, setStressLevel] = useState(5);
  const [moodScore, setMoodScore] = useState(7);

  const [sleepQuality, setSleepQuality] = useState(7);
  const [bedtimeConsistencyScore, setBedtimeConsistencyScore] = useState(70);
  const [caffeineMg, setCaffeineMg] = useState(0);
  const [lateEatingHoursBeforeSleep, setLateEatingHoursBeforeSleep] = useState(3);
  const [exerciseType, setExerciseType] = useState<ExerciseType>('walking');
  const [exerciseIntensity, setExerciseIntensity] = useState<ExerciseIntensity>('moderate');
  const [sedentaryHours, setSedentaryHours] = useState(7);
  const [stepsEstimated, setStepsEstimated] = useState(5000);
  const [cognitiveLoad, setCognitiveLoad] = useState(5);
  const [notes, setNotes] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const applyQuickPreset = (preset: 'easy' | 'balanced' | 'busy') => {
    if (preset === 'easy') {
      setSleepHours(8);
      setWaterLitres(2.5);
      setExerciseMinutes(30);
      setNutritionQualityScore(80);
      setStressLevel(3);
      setMoodScore(8);
    } else if (preset === 'busy') {
      setSleepHours(5.5);
      setWaterLitres(1.2);
      setExerciseMinutes(5);
      setNutritionQualityScore(50);
      setStressLevel(8);
      setMoodScore(4);
    } else {
      setSleepHours(7);
      setWaterLitres(2);
      setExerciseMinutes(20);
      setNutritionQualityScore(70);
      setStressLevel(5);
      setMoodScore(7);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSavedNotice(null);
    setFormError(null);
    if (!Number.isFinite(sleepHours) || sleepHours < 0 || sleepHours > 16) {
      setFormError('Enter sleep between 0 and 16 hours.');
      return;
    }
    try {
      await onSubmitEntry({
        date,
        // Meal details are optional. The nutrition quality rating is enough for a quick check-in.
        meals: [],
        nutritionQualityScore,
        waterIntakeMl: Math.round(waterLitres * 1000),
        caffeineMg,
        lateEatingHoursBeforeSleep,
        sleepHours,
        sleepQuality,
        bedtimeConsistencyScore,
        exerciseMinutes,
        exerciseType: exerciseMinutes === 0 ? 'none' : exerciseType,
        exerciseIntensity: exerciseMinutes === 0 ? 'none' : exerciseIntensity,
        sedentaryHours,
        stepsEstimated,
        stressLevel,
        cognitiveLoad,
        moodScore,
        notes: notes.trim() || undefined,
      });
      setSavedNotice('Your check-in is saved. BODYVERSE AI has updated the Digital Twin analysis.');
    } catch (error) {
      setFormError((error as Error).message || 'Could not save your check-in. Please try again.');
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <form onSubmit={handleSubmit} className="glass-panel space-y-6 rounded-2xl p-5 sm:p-7">
        <div className="flex flex-col gap-3 border-b border-slate-700 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-300">Quick daily check-in</p>
            <h2 className="mt-1 text-2xl font-bold text-white">How was your day?</h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-300">
              Six simple answers are enough to get started. No meal-by-meal logging required.
            </p>
          </div>
          <Field label="Date">
            <input className={inputClass} type="date" value={date} max={todayIso()} onChange={(e) => setDate(e.target.value)} required />
          </Field>
        </div>

        <div className="rounded-xl border border-cyan-400/20 bg-cyan-950/20 p-3 text-sm text-cyan-100">
          <div className="flex items-start gap-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <p>Use your best estimate. You can leave the optional details closed and finish this check-in in about a minute.</p>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <Field label={`Sleep last night — ${sleepHours.toFixed(1)} hours`} helper="Move the slider to roughly match how long you slept.">
            <input className="mt-3 w-full accent-cyan-400" type="range" min="0" max="16" step="0.5" value={sleepHours} onChange={(e) => setSleepHours(Number(e.target.value))} />
            <div className="flex justify-between text-xs text-slate-400"><span>0 h</span><span>16 h</span></div>
          </Field>

          <Field label={`Water today — ${waterLitres.toFixed(1)} litres`} helper="Approximate total water and other non-alcoholic drinks.">
            <input className="mt-3 w-full accent-cyan-400" type="range" min="0" max="5" step="0.1" value={waterLitres} onChange={(e) => setWaterLitres(Number(e.target.value))} />
            <div className="flex justify-between text-xs text-slate-400"><span>0 L</span><span>5 L</span></div>
          </Field>

          <Field label={`Movement / exercise — ${exerciseMinutes} minutes`} helper="Count walking, sports, gym, cycling or other movement.">
            <input className="mt-3 w-full accent-cyan-400" type="range" min="0" max="180" step="5" value={exerciseMinutes} onChange={(e) => setExerciseMinutes(Number(e.target.value))} />
            <div className="flex justify-between text-xs text-slate-400"><span>0 min</span><span>180 min</span></div>
          </Field>

          <Field label={`Meal balance — ${nutritionQualityScore}/100`} helper="Choose how balanced your meals felt today; this is your own estimate.">
            <input className="mt-3 w-full accent-cyan-400" type="range" min="0" max="100" step="5" value={nutritionQualityScore} onChange={(e) => setNutritionQualityScore(Number(e.target.value))} />
            <div className="flex justify-between text-xs text-slate-400"><span>Not balanced</span><span>Very balanced</span></div>
          </Field>

          <Field label={`Stress level — ${stressLevel}/10`} helper="1 = very relaxed · 10 = extremely stressed">
            <input className="mt-3 w-full accent-cyan-400" type="range" min="1" max="10" value={stressLevel} onChange={(e) => setStressLevel(Number(e.target.value))} />
            <div className="flex justify-between text-xs text-slate-400"><span>Relaxed</span><span>Very stressed</span></div>
          </Field>

          <Field label={`Mood / energy — ${moodScore}/10`} helper="1 = very low · 10 = very good">
            <input className="mt-3 w-full accent-cyan-400" type="range" min="1" max="10" value={moodScore} onChange={(e) => setMoodScore(Number(e.target.value))} />
            <div className="flex justify-between text-xs text-slate-400"><span>Low</span><span>Very good</span></div>
          </Field>
        </div>

        <div className="rounded-xl border border-slate-700 bg-slate-950/40 p-4">
          <button
            type="button"
            onClick={() => setShowAdvanced((open) => !open)}
            aria-expanded={showAdvanced}
            className="flex w-full items-center justify-between gap-3 text-left"
          >
            <span>
              <span className="block text-sm font-semibold text-white">Optional details</span>
              <span className="mt-1 block text-xs text-slate-400">Only open this if you want a more detailed analysis.</span>
            </span>
            <ChevronDown className={`h-5 w-5 text-cyan-300 transition-transform ${showAdvanced ? 'rotate-180' : ''}`} />
          </button>

          {showAdvanced && (
            <div className="mt-5 grid gap-4 border-t border-slate-700 pt-5 sm:grid-cols-2">
              <Field label={`Sleep quality — ${sleepQuality}/10`}>
                <input className="mt-3 w-full accent-cyan-400" type="range" min="1" max="10" value={sleepQuality} onChange={(e) => setSleepQuality(Number(e.target.value))} />
              </Field>
              <Field label={`Regular bedtime — ${bedtimeConsistencyScore}%`}>
                <input className="mt-3 w-full accent-cyan-400" type="range" min="0" max="100" step="5" value={bedtimeConsistencyScore} onChange={(e) => setBedtimeConsistencyScore(Number(e.target.value))} />
              </Field>
              <Field label={`Caffeine — ${caffeineMg} mg`} helper="Approximate coffee, tea and energy drinks.">
                <input className={inputClass} type="number" min="0" max="1200" step="10" value={caffeineMg} onChange={(e) => setCaffeineMg(Number(e.target.value))} />
              </Field>
              <Field label={`Time between last meal and sleep — ${lateEatingHoursBeforeSleep} hours`}>
                <input className="mt-3 w-full accent-cyan-400" type="range" min="0" max="12" step="0.5" value={lateEatingHoursBeforeSleep} onChange={(e) => setLateEatingHoursBeforeSleep(Number(e.target.value))} />
              </Field>
              <Field label="Activity type">
                <select className={inputClass} value={exerciseType} onChange={(e) => setExerciseType(e.target.value as ExerciseType)}>
                  <option value="none">No exercise</option><option value="walking">Walking</option><option value="zone2_cardio">Cardio / cycling</option><option value="hiit">HIIT</option><option value="strength">Strength training</option><option value="mobility_yoga">Yoga / mobility</option>
                </select>
              </Field>
              <Field label="Activity intensity">
                <select className={inputClass} value={exerciseIntensity} onChange={(e) => setExerciseIntensity(e.target.value as ExerciseIntensity)}>
                  <option value="none">None</option><option value="low">Light</option><option value="moderate">Moderate</option><option value="vigorous">Vigorous</option>
                </select>
              </Field>
              <Field label={`Sitting time — ${sedentaryHours} hours`}>
                <input className="mt-3 w-full accent-cyan-400" type="range" min="0" max="20" step="0.5" value={sedentaryHours} onChange={(e) => setSedentaryHours(Number(e.target.value))} />
              </Field>
              <Field label="Estimated steps">
                <input className={inputClass} type="number" min="0" max="60000" step="100" value={stepsEstimated} onChange={(e) => setStepsEstimated(Number(e.target.value))} />
              </Field>
              <Field label={`Mental workload — ${cognitiveLoad}/10`}>
                <input className="mt-3 w-full accent-cyan-400" type="range" min="1" max="10" value={cognitiveLoad} onChange={(e) => setCognitiveLoad(Number(e.target.value))} />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Anything else? (optional)">
                  <textarea className={`${inputClass} min-h-24 resize-y`} value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} placeholder="Example: exams, travel, workout, unusual routine..." />
                </Field>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-semibold text-slate-300">Quick fill:</span>
          <QuickChoice value="Typical day" selected={false} onClick={() => applyQuickPreset('balanced')} />
          <QuickChoice value="Restful day" selected={false} onClick={() => applyQuickPreset('easy')} />
          <QuickChoice value="Busy day" selected={false} onClick={() => applyQuickPreset('busy')} />
          <span className="text-xs text-slate-500">These are editable starting points, not measured data.</span>
        </div>

        {formError && (
          <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">{formError}</div>
        )}
        {savedNotice && (
          <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/30 px-4 py-3 text-sm text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{savedNotice}</span>
          </div>
        )}

        <div className="flex flex-col gap-3 border-t border-slate-700 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-xl text-xs leading-relaxed text-slate-400">
            Your entries are self-reported. BODYVERSE provides educational estimates, not medical measurements or diagnosis.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-cyan-400 px-6 py-3 text-base font-bold text-slate-950 shadow-lg shadow-cyan-950/30 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Sparkles className="h-5 w-5" />
            {submitting ? 'Saving and analyzing…' : 'Save my day & update my Twin'}
          </button>
        </div>
      </form>

      <p className="text-center text-xs text-slate-500">
        Your personal check-in is shown in your profile status. Historical lifestyle database cards are intentionally hidden from this page.
      </p>
    </div>
  );
};
