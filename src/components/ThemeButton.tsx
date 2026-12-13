"use client";

export function ThemeButton() {
  return (
    <button
      data-testid="tema"
      onClick={() => {
        const root = document.documentElement;
        const dark = root.dataset.theme ? root.dataset.theme === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
        root.dataset.theme = dark ? "light" : "dark";
      }}
    >
      Tema
    </button>
  );
}
