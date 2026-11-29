import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";

import { ArrowLeft } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";

export const DialogFeedbackContext = createContext("");

/** Shared accessible shell: focus trapping, Escape and focus restoration. */
export function DemoModal({ title, children, onClose, onBack, busy = false }: { title: string; children: ReactNode; onClose: () => void; onBack?: () => void; busy?: boolean }) {
  const error = useContext(DialogFeedbackContext);
  const returnFocus = useRef(document.activeElement instanceof HTMLElement ? document.activeElement : null);
  useEffect(() => {
    const background = document.getElementById("root");
    if (!background) return;
    const previous = background.inert;
    background.inert = true;
    return () => { background.inert = previous; };
  }, []);
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent aria-describedby={undefined}
        onCloseAutoFocus={event => {
          event.preventDefault();
          requestAnimationFrame(() => {
            const target = returnFocus.current;
            if (target?.isConnected && !target.closest("[inert]") && !target.matches(":disabled")) target.focus();
            else document.getElementById("page-heading")?.focus();
          });
        }}
        onEscapeKeyDown={e => { if (busy) e.preventDefault(); }}
        onInteractOutside={e => { if (busy) e.preventDefault(); }}
        className={`cj-dialog block max-h-[90dvh] overflow-y-auto rounded-3xl border-0 p-0 sm:max-w-xl ${busy ? "[&>button]:hidden" : ""}`}>
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <div className="sticky top-0 z-10 border-b border-gray-200 bg-white px-4 py-2 pr-12">
          <button type="button" disabled={busy} onClick={onBack ?? onClose}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-bold text-blue-900 transition-colors hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-50">
            <ArrowLeft size={18} aria-hidden="true" />Volver
          </button>
        </div>
        <span role="status" className="sr-only">{busy ? "Guardando cambios. Espera un momento." : ""}</span>
        {error && <p role="alert" className="mx-6 mt-4 rounded-xl border border-rose-700 bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}
        {children}
      </DialogContent>
    </Dialog>
  );
}
