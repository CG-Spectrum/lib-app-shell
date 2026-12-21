/** @jsxRuntime automatic */
"use client";
import { useEffect, useState } from "react";
import { applyTheme, isLightTheme, isTheme, type Theme } from "./theme";
import { themeToggleAriaLabel, toggledTheme } from "./usermenu-logic";

// Light/dark toggle for a header that wants one icon rather than the picker
// in UserMenu. The server can't know the active theme (it's resolved pre-paint
// from cookie/OS by THEME_INIT_SCRIPT), so the icon renders only after mount;
// the button box is reserved either way, no layout shift.
//
// v3.36: six themes, so this toggles FAMILY. From any light-family theme it
// goes to dark, from any dark-family one to light. The other four are chosen
// from the UserMenu picker; a one-press control cannot cycle six without the
// reader losing track of where they are.
export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    const stamped = document.documentElement.dataset.theme;
    setTheme(isTheme(stamped) ? stamped : "dark");
  }, []);

  const toggle = () => {
    if (!theme) return;
    const next = toggledTheme(theme);
    applyTheme(next);
    setTheme(next);
  };

  const light = theme !== null && isLightTheme(theme);

  return (
    <button
      type="button"
      aria-label={themeToggleAriaLabel(theme)}
      onClick={toggle}
      className="flex h-7 w-7 items-center justify-center text-text-3 hover:text-accent transition-colors"
    >
      {theme === null ? null : light ? (
        /* sun */
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </svg>
      ) : (
        /* moon */
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      )}
    </button>
  );
}
