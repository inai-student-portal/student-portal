"use client";

import { useEffect, useEffectEvent } from "react";
import { useLocale } from "@/components/layout/LocaleProvider";

const dirtyEvent = "portal-editor-change";
export function editorChanged(dirty = true) {
  window.dispatchEvent(new CustomEvent<boolean>(dirtyEvent, { detail: dirty }));
}

export function EditorGuard() {
  const { msg } = useLocale();
  const confirmLeave = useEffectEvent(() => window.confirm(msg("Несохранённые изменения будут потеряны. Продолжить?")));
  useEffect(() => {
    let dirty = false;
    const setDirty = (event: Event) => { dirty = (event as CustomEvent<boolean>).detail; };
    const fields = (event: Event) => {
      const el = event.target;
      if (el instanceof Element && el.closest("[data-admin-editor]")) dirty = true;
    };
    const widget = (event: MouseEvent) => {
      const el = event.target instanceof Element ? event.target : null;
      if (el?.closest('[data-admin-editor] [role="option"], [data-admin-editor] [role="switch"]')) dirty = true;
    };
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = "";
    };
    const links = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!dirty || !link || link.getAttribute("target") === "_blank" || event.metaKey || event.ctrlKey
          || event.shiftKey || event.altKey || event.button !== 0) return;
      if (new URL(link.getAttribute("href")!, window.location.href).href === window.location.href) return;
      if (!confirmLeave()) {
        event.preventDefault();
        event.stopPropagation();
      } else dirty = false;
    };
    const logout = (event: Event) => {
      if (dirty && !confirmLeave()) event.preventDefault();
      else dirty = false;
    };
    window.addEventListener("portal-before-logout", logout);
    window.addEventListener(dirtyEvent, setDirty);
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("input", fields);
    document.addEventListener("change", fields);
    document.addEventListener("click", links, true);
    document.addEventListener("click", widget, true);
    return () => {
      window.removeEventListener("portal-before-logout", logout);
      window.removeEventListener(dirtyEvent, setDirty);
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("input", fields);
      document.removeEventListener("change", fields);
      document.removeEventListener("click", links, true);
      document.removeEventListener("click", widget, true);
    };
  }, []);
  return null;
}
