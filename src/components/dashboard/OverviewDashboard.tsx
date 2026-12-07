import React, { useEffect, useState } from 'react';
import {
  Brain,
  Droplets,
  Dumbbell,
  Moon,
  Utensils,
} from 'lucide-react';
import type { BodySystemId, DigitalTwinAnalysis, LifestyleEntry } from '@shared/types';
import { DataBadge } from '../common/DataBadge';
import { HumanTwinCanvas } from '../three/HumanTwinCanvas';
import { FoodScanner } from './FoodScanner';

type UserProfile = { fullName: string; age: string; heightCm: string; weightKg: string; wellnessGoal: string };
const PROFILE_STORAGE_KEY = 'bodyverse-user-profile-v1';
const EMPTY_PROFILE: UserProfile = { fullName: '', age: '', heightCm: '', weightKg: '', wellnessGoal: '' };

const UserProfileCard: React.FC = () => {
  const [profile, setProfile] = useState<UserProfile>(EMPTY_PROFILE);
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (stored) setProfile({ ...EMPTY_PROFILE, ...JSON.parse(stored) });
    } catch { /* Ignore invalid local profile data and allow a fresh profile. */ }
  }, []);

  const update = (field: keyof UserProfile, value: string) => setProfile((current) => ({ ...current, [field]: value }));
  const save = (event: React.FormEvent) => {
    event.preventDefault();
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    setEditing(false);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  };

  return (
    <section className="glass-panel rounded-2xl p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900">Your Digital Twin Profile</h2>
          <p className="text-sm text-slate-600">Personal details used to identify your wellness dashboard.</p>
        </div>
        <button onClick={() => setEditing((value) => !value)} className="rounded-lg bg-violet-100 px-3 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-200">
          {editing ? 'Cancel' : profile.fullName ? 'Edit profile' : 'Create profile'}
        </button>
      </div>
      {editing ? (
        <form onSubmit={save} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700">Full name<input value={profile.fullName} onChange={(e) => update('fullName', e.target.value)} placeholder="Enter your name" className="mt-1 w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-slate-900" /></label>
          <label className="text-sm font-medium text-slate-700">Age<input type="number" min="1" max="120" value={profile.age} onChange={(e) => update('age', e.target.value)} placeholder="Age" className="mt-1 w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-slate-900" /></label>
          <label className="text-sm font-medium text-slate-700">Height (cm)<input type="number" min="1" max="260" value={profile.heightCm} onChange={(e) => update('heightCm', e.target.value)} placeholder="Height in cm" className="mt-1 w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-slate-900" /></label>
          <label className="text-sm font-medium text-slate-700">Weight (kg)<input type="number" min="1" max="500" value={profile.weightKg} onChange={(e) => update('weightKg', e.target.value)} placeholder="Weight in kg" className="mt-1 w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-slate-900" /></label>
          <label className="text-sm font-medium text-slate-700 sm:col-span-2">Wellness goal<input value={profile.wellnessGoal} onChange={(e) => update('wellnessGoal', e.target.value)} placeholder="e.g. Improve sleep and daily activity" className="mt-1 w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-slate-900" /></label>
          <div className="flex items-center gap-3 sm:col-span-2"><button type="submit" className="rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800">Save profile</button>{saved && <span className="text-sm font-medium text-emerald-700">Profile saved on this device.</span>}</div>
        </form>
      ) : profile.fullName ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[['Name', profile.fullName], ['Age', profile.age ? `${profile.age} years` : 'Not added'], ['Height', profile.heightCm ? `${profile.heightCm} cm` : 'Not added'], ['Weight', profile.weightKg ? `${profile.weightKg} kg` : 'Not added']].map(([label, value]) => <div key={label} className="rounded-xl bg-violet-50 p-3"><div className="text-xs text-slate-500">{label}</div><div className="mt-1 break-words text-sm font-semibold text-slate-900">{value}</div></div>)}
          <div className="col-span-2 rounded-xl bg-teal-50 p-3 sm:col-span-4"><div className="text-xs text-slate-500">Wellness goal</div><div className="mt-1 text-sm font-semibold text-slate-900">{profile.wellnessGoal || 'Not added'}</div></div>
        </div>
      ) : <p className="rounded-xl bg-violet-50 p-3 text-sm text-slate-700">No profile saved yet. Select <strong>Create profile</strong> to add your details.</p>}
      <p className="mt-3 text-xs text-slate-500">Privacy: these profile fields are stored in this browser on this device. They are not uploaded to the BODYVERSE server or shared with other users.</p>
    </section>
  );
};

const ScoreMethodology: React.FC = () => (
  <details className="glass-panel rounded-2xl p-4">
    <summary className="cursor-pointer text-sm font-bold text-slate-900">How are the 3D body-system scores calculated?</summary>
    <p className="mt-3 text-sm leading-relaxed text-slate-700">Each score (0–100) is generated by a rule-based formula in the app using the latest lifestyle log. The formula starts with a system-specific baseline, adds or subtracts weighted points for relevant inputs, includes the physiology-agent adjustment, then rounds and clamps the result to a defined range. Strain Load is calculated as 100 minus the vitality score (bounded by the app). These are illustrative estimates, not clinical measurements.</p>
    <div className="mt-3 grid gap-2 sm:grid-cols-2">
      {[
        ['Respiratory', 'Exercise type and minutes, sleep duration, self-reported stress, sedentary hours.'],
        ['Muscular', 'Exercise minutes and type, estimated meal protein, sleep duration, sedentary hours.'],
        ['Skeletal', 'Strength/HIIT activity or estimated steps, nutrition quality, sedentary hours, hydration.'],
        ['Cardiovascular', 'Exercise minutes, hydration, sleep duration, stress, sedentary hours.'],
        ['Digestive', 'Nutrition quality, estimated meal fiber and added sugar, hydration, meal-to-sleep interval, stress.'],
        ['Nervous', 'Sleep duration and quality, bedtime consistency, stress, cognitive load, caffeine.'],
      ].map(([name, detail]) => <div key={name} className="rounded-xl bg-violet-50 p-3"><div className="text-sm font-semibold text-violet-900">{name}</div><p className="mt-1 text-sm text-slate-700">{detail}</p></div>)}
    </div>
    <p className="mt-3 text-xs font-medium text-amber-800">Important: the numbers are not obtained from the 3D image, sensors, scans, or blood tests. They are computed from user-entered lifestyle values and the app's programmed rules. They do not diagnose or measure organ health.</p>
  </details>
);

interface OverviewDashboardProps {
  latestEntry: LifestyleEntry;
  analysis: DigitalTwinAnalysis;
  selectedSystem: BodySystemId | null;
  onSelectSystem: (sys: BodySystemId | null) => void;
  onNavigateToLog: () => void;
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  latestEntry,
  analysis,
  selectedSystem,
  onSelectSystem,
  onNavigateToLog,
}) => {
  return (
    <div className="space-y-5">
      <UserProfileCard />
      {latestEntry.dataSource === 'demo_baseline' && (
        <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-xl border-amber-500/25 bg-amber-950/15 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-amber-200">
            <DataBadge type="demo_baseline" />
            <span>
              Displaying seeded 14-day demo baseline ({latestEntry.date}). Log your own daily habits to switch your Digital Twin to live user data.
            </span>
          </div>
          <button
            onClick={onNavigateToLog}
            className="rounded-lg bg-[#00D4FF] px-3 py-1 text-[11px] font-semibold text-slate-950 hover:bg-sky-300"
          >
            Log Your Day →
          </button>
        </div>
      )}

      {/* Top Habit Snapshot Bar */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="glass-panel rounded-xl p-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Sleep</span>
            <Moon className="h-3.5 w-3.5 text-[#00D4FF]" />
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-white">
            {latestEntry.sleepHours}h
          </div>
          <div className="text-[10px] text-slate-400">Quality {latestEntry.sleepQuality}/10</div>
        </div>

        <div className="glass-panel rounded-xl p-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Hydration</span>
            <Droplets className="h-3.5 w-3.5 text-sky-400" />
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-white">
            {(latestEntry.waterIntakeMl / 1000).toFixed(2)}L
          </div>
          <div className="text-[10px] text-slate-400">{latestEntry.waterIntakeMl} ml</div>
        </div>

        <div className="glass-panel rounded-xl p-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Nutrition</span>
            <Utensils className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-white">
            {latestEntry.nutritionQualityScore}
            <span className="text-xs text-slate-400">/100</span>
          </div>
          <div className="text-[10px] text-slate-400">{latestEntry.meals.length} logged meals</div>
        </div>

        <div className="glass-panel rounded-xl p-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Exercise</span>
            <Dumbbell className="h-3.5 w-3.5 text-[#00D4FF]" />
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-white">
            {latestEntry.exerciseMinutes}m
          </div>
          <div className="text-[10px] capitalize text-slate-400">
            {latestEntry.exerciseType.replace('_', ' ')}
          </div>
        </div>

        <div className="glass-panel rounded-xl p-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Sedentary</span>
            <span className="font-mono text-[10px] text-amber-300">SIT</span>
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-white">
            {latestEntry.sedentaryHours}h
          </div>
          <div className="text-[10px] text-slate-400">
            ~{latestEntry.stepsEstimated.toLocaleString()} steps
          </div>
        </div>

        <div className="glass-panel rounded-xl p-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Stress</span>
            <Brain className="h-3.5 w-3.5 text-[#FF3B5C]" />
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-white">
            {latestEntry.stressLevel}
            <span className="text-xs text-slate-400">/10</span>
          </div>
          <div className="text-[10px] text-slate-400">
            Cog load {latestEntry.cognitiveLoad}/10
          </div>
        </div>
      </div>

      <ScoreMethodology />

      {/* Main 3D Twin + Food Scanner Split */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-6">
          <HumanTwinCanvas
            selectedSystem={selectedSystem}
            onSelectSystem={onSelectSystem}
            systems={analysis.systems}
          />
        </div>
        <div className="xl:col-span-6">
          <FoodScanner />
        </div>
      </div>


    </div>
  );
};
