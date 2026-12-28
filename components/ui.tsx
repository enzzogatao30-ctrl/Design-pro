'use client';
import { useEffect, useState } from 'react';
import { useFormStatus } from 'react-dom';
export function Submit({ children, confirmText, className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { confirmText?: string }) {
  const { pending } = useFormStatus();
  return <button {...p} className={className} disabled={pending} onClick={(e) => { if (confirmText && !confirm(confirmText)) e.preventDefault(); }}>{pending ? 'Aguarde…' : children}</button>;
}
export function Toast({ m }: { m?: string }) {
  const [show, set] = useState(true);
  useEffect(() => { set(true); const t = setTimeout(() => set(false), 5000); return () => clearTimeout(t); }, [m]);
  return m && show ? <p role="status" className="toast">{m}</p> : null;
}
