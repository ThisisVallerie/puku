import { useEffect, useRef, useState, type RefObject } from 'react';
import { Bold, Italic, Underline, List, ListOrdered, Plus, X } from 'lucide-react';
import type { StudySession } from './types';

export function Topics({ initial }: { initial: string }) {
  const [rows, setRows] = useState(() => initial.split('\n').filter(Boolean));
  const [draft, setDraft] = useState('');
  const field = useRef<HTMLInputElement>(null);
  function add() {
    if (draft.trim()) {
      setRows([...rows, draft.trim()]);
      setDraft('');
    }
    field.current?.focus();
  }
  return <fieldset className="topics">
    <legend>What did you study?</legend>
    {rows.map((topic, index) => <div key={index}>
      <input aria-label={'Topic ' + (index + 1)} name="topic" value={topic} required pattern=".*\S.*"
        onChange={e => setRows(rows.map((row, i) => index === i ? e.target.value : row))}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); field.current?.focus(); } }}/>
      <button type="button" aria-label={'Remove topic ' + (index + 1)}
        onClick={() => setRows(rows.filter((_, i) => i !== index))}><X size={16}/></button>
    </div>)}
    <div>
      <input ref={field} name="topic" aria-label="Add study topic" placeholder="List a topic…" value={draft}
        required={!rows.length} pattern=".*\S.*" onChange={e => setDraft(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); add(); } }}/>
      <button type="button" aria-label="Add topic" onClick={add}><Plus size={18}/></button>
    </div>
  </fieldset>;
}

// Rebuild only supported formatting, without attributes, before displaying stored notes.
function formattedNotes(html: string) {
  const template = document.createElement('template');
  template.innerHTML = html;
  const allowed = ['B','STRONG','I','EM','U','OL','UL','LI','P','DIV','BR'];
  function copy(source: Node, target: HTMLElement) {
    source.childNodes.forEach(node => {
      if (node.nodeType === Node.TEXT_NODE) target.append(node.textContent || '');
      else if (allowed.includes(node.nodeName)) {
        const child = document.createElement(node.nodeName);
        copy(node, child);
        target.append(child);
      } else copy(node, target);
    });
  }
  const result = document.createElement('div');
  copy(template.content, result);
  return result;
}

const formats = [
  ['bold', 'Bold', Bold], ['italic', 'Italic', Italic], ['underline', 'Underline', Underline],
  ['insertUnorderedList', 'Bulleted list', List], ['insertOrderedList', 'Numbered list', ListOrdered]
] as const;

export function Explanation({ session, editor }: { session: StudySession; editor?: RefObject<HTMLDivElement | null> }) {
  const display = useRef<HTMLDivElement>(null);
  const target = editor ?? display;
  const [active, setActive] = useState<string[]>([]);
  useEffect(() => {
    const box = target.current!;
    if (session.reflectionHtml) box.replaceChildren(...Array.from(formattedNotes(session.reflectionHtml).childNodes));
    else box.textContent = session.reflection || (editor ? '' : 'No explanation recorded.');
    if (!editor) return;
    function check() {
      if (box.contains(document.getSelection()?.anchorNode ?? null)) {
        setActive(formats.filter(([cmd]) => document.queryCommandState(cmd)).map(([cmd]) => cmd));
      }
    }
    document.addEventListener('selectionchange', check);
    return () => document.removeEventListener('selectionchange', check);
  }, [session, editor, target]);

  if (!editor) return <div className="note-body" ref={display}/>;
  return <section className="explanation">
    <h2 id="explain-label">Explain what you studied <span>(optional)</span></h2>
    <div className="note-box">
      <div className="formatting" role="group" aria-label="Text formatting">
        {formats.map(([command, name, Icon]) => <button key={command} type="button"
          aria-label={name} title={name} aria-pressed={active.includes(command)}
          onMouseDown={event => event.preventDefault()}
          onClick={() => {
            editor.current?.focus();
            document.execCommand(command);
            setActive(formats.filter(([cmd]) => document.queryCommandState(cmd)).map(([cmd]) => cmd));
          }}><Icon size={17}/></button>)}
      </div>
      <div className="note-body" ref={editor} role="textbox" aria-multiline="true" aria-labelledby="explain-label"
        contentEditable onDrop={e => e.preventDefault()} onPaste={e => {
          e.preventDefault();
          document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
        }}/>
    </div>
  </section>;
}

export function readExplanation(box: HTMLDivElement) {
  const reflection = box.innerText.trim();
  return { reflection, reflectionHtml: reflection ? formattedNotes(box.innerHTML).innerHTML : '' };
}
