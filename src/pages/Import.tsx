import { useState } from 'react';
import { Link } from 'react-router-dom';
import { validateSet, type Issue, type QuestionSet } from '../engine/schema';
import { useSettings } from '../store/settings';
import { bundledSets } from '../engine/loadSets';
import { toast } from '../store/toasts';
import { download } from './Settings';

const TEMPLATE: QuestionSet = {
  id: 'my-class-final',
  title: 'My Class Final',
  subject: 'Subject',
  color: '#7c5cff',
  icon: '📘',
  description: 'What this set covers.',
  units: [{ id: 'u1', title: 'Unit 1' }],
  items: [
    { id: 'u1-1', unit: 'u1', type: 'term', term: 'Term', definition: 'What it means' },
    { id: 'u1-2', unit: 'u1', type: 'mcq', prompt: 'A question?', choices: ['Right', 'Wrong', 'Wrong', 'Wrong'], answer: 0 },
    { id: 'u1-3', unit: 'u1', type: 'tf', prompt: 'A statement.', answer: true },
    { id: 'u1-4', unit: 'u1', type: 'short', prompt: 'Short answer question?', accept: ['answer', 'alt answer'] },
    { id: 'u1-5', unit: 'u1', type: 'numeric', prompt: '$2 + 2 = ?$', answer: 4 },
    { id: 'u1-6', unit: 'u1', type: 'order', prompt: 'Put in order', sequence: ['First', 'Second', 'Third'] },
    { id: 'u1-7', unit: 'u1', type: 'cloze', text: 'The {{answer}} goes in the blank.' },
  ],
};

export default function Import() {
  const { importedSets, addSet, removeSet } = useSettings();
  const [text, setText] = useState('');
  const [issues, setIssues] = useState<Issue[] | null>(null);
  const [parsed, setParsed] = useState<QuestionSet | null>(null);
  const [drag, setDrag] = useState(false);

  const check = (src: string) => {
    setText(src);
    setParsed(null);
    if (!src.trim()) { setIssues(null); return; }
    let raw: unknown;
    try { raw = JSON.parse(src); } catch (e) {
      setIssues([{ level: 'error', path: 'JSON', message: (e as Error).message }]);
      return;
    }
    const { set, issues } = validateSet(raw);
    setIssues(issues);
    if (set) setParsed(set);
  };

  const save = () => {
    if (!parsed) return;
    if (bundledSets.some((s) => s.id === parsed.id)) {
      toast({ icon: '⚠️', title: 'ID already used', body: `A built-in set already uses "${parsed.id}". Change the id.`, tone: 'bad' });
      return;
    }
    addSet(parsed);
    toast({ icon: '📥', title: `Imported ${parsed.title}`, body: `${parsed.items.length} items`, tone: 'good' });
    setText(''); setIssues(null); setParsed(null);
  };

  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDrag(false);
    const f = e.dataTransfer.files[0];
    if (f) check(await f.text());
  };

  const errors = issues?.filter((i) => i.level === 'error') ?? [];
  const warnings = issues?.filter((i) => i.level === 'warning') ?? [];

  return (
    <div className="page import">
      <h1>Import a question set</h1>
      <p className="muted">
        Paste a set's JSON or drop a <code>.json</code> file. Imported sets live in this browser only. To make a set permanent
        for everyone visiting your site, add the file to <code>src/sets/</code> instead. The format is documented in <code>SETS.md</code>.
      </p>
      <div className={`dropzone ${drag ? 'drag' : ''}`} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={onDrop}>
        <textarea className="input code" rows={14} spellCheck={false} placeholder='{ "id": "my-class", "title": …, "units": […], "items": […] }'
          value={text} onChange={(e) => check(e.target.value)} />
        {drag && <div className="drop-hint">Drop to load</div>}
      </div>
      <div className="row-btns">
        <button className="btn btn-primary" disabled={!parsed} onClick={save}>Save set</button>
        <button className="btn btn-ghost" onClick={() => download('template-set.json', TEMPLATE)}>Download template</button>
        <button className="btn btn-ghost" onClick={() => check(JSON.stringify(TEMPLATE, null, 2))}>Load template</button>
      </div>
      {issues && (
        <div className="issues">
          {parsed && <div className="issue ok">✓ Valid: <b>{parsed.title}</b> with {parsed.items.length} items in {parsed.units.length} units.</div>}
          {errors.map((i, k) => <div key={k} className="issue error"><b>Error</b> <code>{i.path}</code> {i.message}</div>)}
          {warnings.map((i, k) => <div key={k} className="issue warning"><b>Warning</b> <code>{i.path}</code> {i.message}</div>)}
        </div>
      )}

      <h2>Imported sets</h2>
      {importedSets.length === 0 && <p className="muted">None yet.</p>}
      <div className="hs-table">
        {importedSets.map((s) => (
          <div className="hs-row" key={s.id}>
            <Link to={`/set/${s.id}`}>{s.icon} {s.title}</Link>
            <span className="muted">{s.items.length} items</span>
            <span className="row-btns">
              <button className="btn btn-sm btn-ghost" onClick={() => download(`${s.id}.json`, s)}>Download</button>
              <button className="btn btn-sm btn-ghost danger" onClick={() => { if (confirm(`Remove ${s.title}?`)) removeSet(s.id); }}>Remove</button>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
