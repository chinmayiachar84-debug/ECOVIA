import React, { useRef, useState } from 'react';
import { Camera, ImagePlus, LoaderCircle, ScanLine, Utensils } from 'lucide-react';
import { apiClient, type FoodScanResult } from '../../api/client';

export const FoodScanner: React.FC = () => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [result, setResult] = useState<FoodScanResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const scan = async (file?: File) => {
    if (!file) return;
    setError(''); setResult(null);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setError('Please choose a JPG, PNG or WEBP image.'); return; }
    const url = URL.createObjectURL(file); setPreview(url); setBusy(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file);
      });
      const base64 = dataUrl.split(',')[1];
      const response = await apiClient.scanFood(base64, file.type as 'image/jpeg' | 'image/png' | 'image/webp');
      setResult(response);
    } catch (e) { setError((e as Error).message || 'Could not scan this image. Open Settings, add your Gemini API key, select Apply AI Settings, then try again.'); }
    finally { setBusy(false); }
  };

  return <section className="food-scanner-card rounded-2xl border p-4 sm:p-5">
    <div className="flex items-center gap-3"><span className="food-scanner-icon"><ScanLine className="h-5 w-5" /></span><div><h2 className="text-lg font-bold">Food & Nutrition Scanner</h2><p className="text-sm food-muted">Take a photo of your meal to estimate its nutrition. Live scanning requires a Gemini API key in Settings.</p></div></div>
    <input ref={inputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => scan(e.target.files?.[0])} />
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <button onClick={() => inputRef.current?.click()} className="food-scan-button inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 font-semibold"><Camera className="h-5 w-5"/> Open camera / take photo</button>
      <button onClick={() => { if (inputRef.current) { inputRef.current.removeAttribute('capture'); inputRef.current.click(); inputRef.current.setAttribute('capture', 'environment'); } }} className="food-upload-button inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 font-semibold"><ImagePlus className="h-5 w-5"/> Upload food photo</button>
    </div>
    {preview && <div className="mt-4 grid gap-4 md:grid-cols-[150px_1fr]"><img src={preview} alt="Selected food" className="h-36 w-full rounded-xl object-cover"/><div className="flex items-center">{busy ? <p className="flex items-center gap-2 food-muted"><LoaderCircle className="h-5 w-5 animate-spin"/> Estimating calories and nutrients…</p> : result ? <div><p className="font-semibold">{result.foodName}</p><p className="text-sm food-muted">Estimated serving: {result.serving}</p><p className="mt-1 text-2xl font-bold">{Math.round(result.caloriesKcal)} kcal</p></div> : <p className="text-sm food-muted">Photo ready to scan.</p>}</div></div>}
    {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
    {result && <div className="mt-4 rounded-xl bg-white/80 p-3"><div className="mb-2 flex items-center gap-2 font-semibold"><Utensils className="h-4 w-4"/> Estimated nutrients</div><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{result.nutrients.map((n) => <div key={n.name} className="rounded-lg bg-violet-50 p-3"><p className="text-xs food-muted">{n.name}</p><p className="font-semibold">{n.amount} {n.unit}</p></div>)}</div><p className="mt-3 text-xs food-muted">{result.note} Estimates from a photo are approximate and depend on portion size and ingredients.</p></div>}
    {!result && !preview && <p className="mt-3 text-xs food-muted">For best results, photograph one meal in good lighting with the whole portion visible.</p>}
  </section>;
};
