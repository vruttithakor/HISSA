"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

interface ThemeContextValue {
  dark: boolean;
  toggleTheme: () => void;
  setDark: (v: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  dark: false,
  toggleTheme: () => {},
  setDark: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [dark, setDarkState] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("hissa_theme");
    const isDark = saved === "dark";
    setDarkState(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  const setDark = (value: boolean) => {
    setDarkState(value);
    localStorage.setItem("hissa_theme", value ? "dark" : "light");
    document.documentElement.classList.toggle("dark", value);
  };

  const toggleTheme = () => setDark(!dark);

  return (
    <ThemeContext.Provider value={{ dark, toggleTheme, setDark }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
