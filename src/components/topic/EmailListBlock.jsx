import React, { useState } from 'react';
import { Mail, Copy, Check } from 'lucide-react';

// Bloque "email_list": recordatorio de destinatarios con cada correo copiable
// y un botón para copiar todos juntos (separados por punto y coma, listos para el campo "Para").
// { type: 'email_list', title, content?, emails: ['a@b.cl', ...] }

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}

export default function EmailListBlock({ block }) {
  const emails = (block?.emails || []).filter(e => typeof e === 'string' && e.includes('@'));
  const [copied, setCopied] = useState(null);

  const copy = async (key, text) => {
    if (await copyText(text)) {
      setCopied(key);
      window.setTimeout(() => setCopied(current => (current === key ? null : current)), 1600);
    }
  };

  if (emails.length === 0) return null;
  const all = emails.join('; ');

  return (
    <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-white text-blue-700 ring-1 ring-blue-200">
            <Mail className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="text-[15px] font-bold leading-snug text-slate-900">{block.title || 'Destinatarios'}</h3>
            {block.content && <p className="mt-0.5 text-sm leading-snug text-slate-700">{block.content}</p>}
          </div>
        </div>
        <button
          type="button"
          onClick={() => copy('__all', all)}
          className="inline-flex h-9 flex-none items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-[13px] font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-blue-700 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
        >
          {copied === '__all' ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          {copied === '__all' ? 'Copiados' : `Copiar los ${emails.length}`}
        </button>
      </div>

      <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
        {emails.map(email => (
          <li key={email}>
            <button
              type="button"
              onClick={() => copy(email, email)}
              aria-label={`Copiar ${email}`}
              className="group flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-blue-100 bg-white px-3 py-2 text-left transition-colors hover:border-blue-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <span className="min-w-0 select-all break-all font-mono text-[13px] text-slate-800">{email}</span>
              <span className={`flex flex-none items-center gap-1 text-xs font-semibold ${copied === email ? 'text-emerald-700' : 'text-slate-400 group-hover:text-blue-700'}`} aria-live="polite">
                {copied === email ? <><Check className="h-3.5 w-3.5" aria-hidden="true" />Copiado</> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
