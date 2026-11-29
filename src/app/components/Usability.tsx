import { useEffect, useId, useRef, useState } from "react";
import { AlertTriangle, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { DemoModal } from "./DemoModal";

export const feedback = "transition-colors motion-safe:active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

export function PasswordField({ label, value, onChange, newPassword = false, busy = false, invalid = false }: {
  label: string; value: string; onChange: (value: string) => void;
  newPassword?: boolean; busy?: boolean; invalid?: boolean;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return <div>
    <label htmlFor={id} className="block text-xs font-bold text-gray-700">{label}<span aria-hidden="true"> *</span></label>
    <div className="relative mt-1.5">
      <input id={id} required minLength={newPassword ? 8 : 1} value={value}
        onChange={e => onChange(e.target.value)} type={visible ? "text" : "password"}
        autoComplete={newPassword ? "new-password" : "current-password"} disabled={busy}
        name={newPassword ? "new-password" : "password"} spellCheck={false} autoCapitalize="none" aria-invalid={invalid || undefined} aria-describedby={newPassword ? `${id}-hint` : undefined}
        className={`w-full rounded-xl border bg-gray-50 py-3 pl-3 pr-14 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-blue-500 ${invalid ? "border-rose-500" : "border-gray-300"}`} />
      <button type="button" disabled={busy} aria-controls={id} aria-pressed={visible}
        aria-label={`${visible ? "Ocultar" : "Mostrar"} ${label === "Repite la contraseña" ? "confirmación de contraseña" : "contraseña"}`}
        title={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
        onClick={() => setVisible(v => !v)}
        className={`${feedback} absolute right-0.5 top-0.5 flex h-11 w-11 items-center justify-center rounded-lg text-blue-900 hover:bg-blue-100 ${visible ? "bg-blue-100" : ""}`}>
        {visible ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
      </button>
    </div>
    {newPassword && <p id={`${id}-hint`} className={`mt-2 text-xs ${invalid ? "text-rose-700" : "text-gray-500"}`}>
      {invalid ? "Las contraseñas no coinciden. Revisa lo que escribiste." : "Usa al menos 8 caracteres."}
    </p>}
  </div>;
}

export function Confirmation({ title, description, confirmLabel, busy, onClose, onConfirm }: {
  title: string; description: string; confirmLabel: string; busy: boolean;
  onClose: () => void; onConfirm: () => void;
}) {
  return <DemoModal title={title} onClose={onClose} busy={busy}>
    <div className="space-y-5 p-6">
      <div className="flex items-center gap-3 text-rose-800"><AlertTriangle size={24} /><h2 className="text-lg font-bold">{title}</h2></div>
      <p className="text-sm leading-relaxed text-gray-600">{description}</p>
      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" disabled={busy} onClick={onClose} className={`${feedback} rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-bold text-gray-700 hover:bg-gray-100`}>Conservar y volver</button>
        <button type="button" disabled={busy} onClick={onConfirm} className={`${feedback} inline-flex items-center gap-2 rounded-xl bg-rose-700 px-4 py-3 text-sm font-bold text-white hover:bg-rose-800`}>
          {busy && <LoaderCircle size={17} className="motion-safe:animate-spin" aria-hidden="true" />}{busy ? "Guardando…" : confirmLabel}
        </button>
      </div>
    </div>
  </DemoModal>;
}

/** Announce single-page navigation and move keyboard focus to the new content. */
export function PageHeading({ title }: { title: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    document.title = `${title} | CeroJale`;
    heading.current?.focus({ preventScroll: true });
  }, [title]);
  return <h1 ref={heading} id="page-heading" tabIndex={-1} className="text-lg font-bold text-gray-900">{title}</h1>;
}
