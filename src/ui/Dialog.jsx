import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

// The dashboard's own dialogs, instead of the browser's confirm() / prompt() boxes: clear title, the risk spelled
// out, a proper date picker where a date is asked, and a red button only for what cannot be undone.
//   const dialog = useDialog();
//   if (await dialog.confirm({ title, message, ok: 'Suspend', tone: 'danger' })) ...
//   const reason = await dialog.prompt({ title, message, label, input: 'text' | 'date' | 'textarea', value }); // null = cancelled

const DialogContext = createContext(null);

export function useDialog() {
  return useContext(DialogContext);
}

export function DialogProvider({ children }) {
  const [state, setState] = useState(null);
  const open = useCallback((opts) => new Promise((resolve) => setState({ ...opts, resolve })), []);
  const api = useRef({
    confirm: (o) => open({ kind: 'confirm', ...o }),
    prompt: (o) => open({ kind: 'prompt', ...o }),
    alert: (o) => open({ kind: 'alert', ...o }),
  }).current;
  return (
    <DialogContext.Provider value={api}>
      {children}
      {state && <DialogBox state={state} close={(v) => { state.resolve(v); setState(null); }} />}
    </DialogContext.Provider>
  );
}

function DialogBox({ state, close }) {
  const { kind, title, message, ok, cancel, tone, input, label, value, required, placeholder, check } = state;
  const [text, setText] = useState(value ?? '');
  const [error, setError] = useState('');
  const field = useRef(null);
  const cancelValue = kind === 'prompt' ? null : false;

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') close(cancelValue); };
    window.addEventListener('keydown', onKey);
    (field.current || document.querySelector('.dlg-actions button:last-child'))?.focus();
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function submit(e) {
    e?.preventDefault();
    if (kind !== 'prompt') { close(true); return; }
    const v = text.trim();
    if (required && !v) { setError('Please fill this in.'); return; }
    const problem = check ? check(v) : '';
    if (problem) { setError(problem); return; }
    close(v);
  }

  return (
    <div className="dlg-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) close(cancelValue); }}>
      <form className={`dlg dlg-${tone || 'normal'}`} role="dialog" aria-modal="true" aria-labelledby="dlg-title" onSubmit={submit}>
        <h3 id="dlg-title">{title || (kind === 'alert' ? 'Note' : 'Are you sure?')}</h3>
        {message && <div className="dlg-message">{message}</div>}
        {kind === 'prompt' && (
          <label className="dlg-field">
            {label && <span className="field-label">{label}</span>}
            {input === 'textarea'
              ? <textarea ref={field} rows={3} value={text} placeholder={placeholder} onChange={(e) => { setText(e.target.value); setError(''); }} />
              : <input ref={field} type={input || 'text'} value={text} placeholder={placeholder} onChange={(e) => { setText(e.target.value); setError(''); }} />}
          </label>
        )}
        {error && <div className="error">{error}</div>}
        <div className="dlg-actions">
          {kind !== 'alert' && <button type="button" className="secondary" onClick={() => close(cancelValue)}>{cancel || 'Cancel'}</button>}
          <button type="submit" className={tone === 'danger' ? 'danger' : tone === 'warn' ? 'warn' : ''}>{ok || (kind === 'alert' ? 'OK' : 'Yes')}</button>
        </div>
      </form>
    </div>
  );
}
