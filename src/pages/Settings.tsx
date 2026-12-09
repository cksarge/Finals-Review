import { useRef } from 'react';
import { useSettings } from '../store/settings';
import { useProgress } from '../store/progress';
import { renameId } from '../store/renames';
import { toast } from '../store/toasts';
import { sfx } from '../engine/sound';

function Toggle({ on, onChange, label, desc }: { on: boolean; onChange: (v: boolean) => void; label: string; desc?: string }) {
  return (
    <label className="toggle-row">
      <span><b>{label}</b>{desc && <small>{desc}</small>}</span>
      <button className={`switch ${on ? 'on' : ''}`} role="switch" aria-checked={on} onClick={() => onChange(!on)}><span /></button>
    </label>
  );
}

export function download(name: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default function Settings() {
  const s = useSettings();
  const fileRef = useRef<HTMLInputElement>(null);

  const exportProgress = () => {
    const { stats, starred, xp, totalAnswered, totalCorrect, streak, daily, highScores, modePlays, badges, history, unitSelection, lastSetId } = useProgress.getState();
    download(`final-review-progress-${new Date().toISOString().slice(0, 10)}.json`,
      { kind: 'final-review-progress', version: 1, myClasses: useSettings.getState().myClasses, data: { stats, starred, xp, totalAnswered, totalCorrect, streak, daily, highScores, modePlays, badges, history, unitSelection, lastSetId } });
  };

  const importProgress = async (f: File) => {
    try {
      const j = JSON.parse(await f.text());
      if (j.kind !== 'final-review-progress') throw new Error('Not a progress file');
      if (!confirm('Replace your current progress with this file?')) return;
      useProgress.getState().importState(j.data);
      if (Array.isArray(j.myClasses)) useSettings.getState().set({ myClasses: [...new Set<string>((j.myClasses as string[]).map(renameId))], pickedClasses: true });
      toast({ icon: '✅', title: 'Progress restored', tone: 'good' });
    } catch (e) {
      toast({ icon: '⚠️', title: 'Could not import', body: String((e as Error).message), tone: 'bad' });
    }
  };

  return (
    <div className="page settings">
      <h1>Settings</h1>
      <section className="card-section">
        <h2>Feel</h2>
        <Toggle label="Dark mode" on={s.theme === 'dark'} onChange={(v) => s.set({ theme: v ? 'dark' : 'light' })} />
        <Toggle label="Sound effects" on={s.sound} onChange={(v) => { s.set({ sound: v }); if (v) setTimeout(sfx.correct, 50); }} />
        {s.sound && (
          <label className="toggle-row">
            <span><b>Volume</b></span>
            <input type="range" min={0} max={1} step={0.05} value={s.volume} onChange={(e) => s.set({ volume: Number(e.target.value) })} onMouseUp={() => sfx.correct()} />
          </label>
        )}
        <Toggle label="Confetti" on={s.confetti} onChange={(v) => s.set({ confetti: v })} />
        <Toggle label="Reduce motion" desc="Tones down animations everywhere." on={s.reducedMotion} onChange={(v) => s.set({ reducedMotion: v })} />
      </section>
      <section className="card-section">
        <h2>Progress</h2>
        <p className="muted small">Progress is stored in this browser only. Export it to back up or move to another device.</p>
        <div className="row-btns">
          <button className="btn" onClick={exportProgress}>Export progress</button>
          <button className="btn" onClick={() => fileRef.current?.click()}>Import progress</button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && importProgress(e.target.files[0])} />
          <button className="btn btn-ghost danger" onClick={() => { if (confirm('Erase ALL progress, XP, and badges? This cannot be undone.')) { useProgress.getState().resetAll(); toast({ icon: '🧹', title: 'Progress reset' }); } }}>Reset everything</button>
        </div>
      </section>
      <section className="card-section">
        <h2>Keyboard shortcuts</h2>
        <div className="kbd-grid">
          <span><kbd>1</kbd>–<kbd>4</kbd></span><span>Pick an answer</span>
          <span><kbd>T</kbd> / <kbd>F</kbd></span><span>True / false</span>
          <span><kbd>↵</kbd></span><span>Check / continue</span>
          <span><kbd>Space</kbd></span><span>Flip flashcard</span>
          <span><kbd>←</kbd> <kbd>→</kbd></span><span>Previous / next card, or steer in games</span>
          <span><kbd>↑</kbd> <kbd>↓</kbd></span><span>Sort card: know it / still learning</span>
        </div>
      </section>
    </div>
  );
}
