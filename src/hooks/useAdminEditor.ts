import { useEffect, useRef, useState } from "react";

export function useAdminEditor() {
  const [open, setOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const dirty = useRef(false);
  const panel = useRef<HTMLElement>(null);
  const origin = useRef<HTMLElement | null>(null);

  useEffect(() => {
    function warn(event: BeforeUnloadEvent) {
      if (dirty.current) {
        event.preventDefault();
        event.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  function canLeave() {
    return !isSaving && (!dirty.current || window.confirm("尚有未儲存的變更，要放棄這些變更嗎？"));
  }

  function begin() {
    if (!canLeave()) return false;
    origin.current = document.activeElement as HTMLElement | null;
    dirty.current = false;
    setOpen(true);
    requestAnimationFrame(() => {
      panel.current?.focus({ preventScroll: true });
      panel.current?.scrollIntoView({ block: "start" });
    });
    return true;
  }

  function close(restore = true) {
    dirty.current = false;
    setOpen(false);
    if (restore) requestAnimationFrame(() => origin.current?.focus());
  }

  return { open, panel, begin, canLeave, close, isSaving, setIsSaving,
    markDirty: () => { dirty.current = true; } };
}

export type AdminEditor = ReturnType<typeof useAdminEditor>;
