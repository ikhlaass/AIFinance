// @ts-nocheck
/* eslint-disable */
import React, { createContext, useContext, useMemo, useState } from 'react';

// Brand identity: hybrid violet -> indigo -> blue gradient, cyan accent.
const palettes = {
  light: {
    mode: 'light',
    bg: '#F4F6FB',
    surface: '#FFFFFF',
    surfaceAlt: '#F1F4FB',
    chipBg: '#EEF1FB',
    walletCardBg: '#E7EBFA',
    border: '#E8ECF5',
    textPrimary: '#0B1220',
    textSecondary: '#475569',
    textMuted: '#8A93A7',
    // Signature brand gradient (used on hero/balance card)
    navyGradient: ['#7C3AED', '#4F46E5', '#2563EB'],
    gradientBlue: ['#4F46E5', '#2563EB'],
    gradientPurple: ['#7C3AED', '#6366F1'],
    aiGradient: ['#7C3AED', '#4F46E5', '#22D3EE'],
    accentBlue: '#4F46E5',
    accentBlueSoft: 'rgba(79,70,229,0.09)',
    accentSky: '#22D3EE',
    accentSkySoft: 'rgba(34,211,238,0.14)',
    accentPurple: '#7C3AED',
    accentPurpleSoft: 'rgba(124,58,237,0.09)',
    green: '#16A34A',
    greenSoft: 'rgba(22,163,74,0.10)',
    red: '#E11D48',
    redSoft: 'rgba(225,29,72,0.10)',
    amber: '#D97706',
    amberSoft: 'rgba(217,119,6,0.10)',
    tabBarBg: '#FFFFFF',
    tabBarBorder: 'rgba(15,23,42,0.06)',
    overlay: 'rgba(15,23,42,0.45)',
    statusBar: 'dark',
    cardShadow: {
      shadowColor: '#4F46E5',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.08,
      shadowRadius: 18,
      elevation: 3,
    },
  },
  dark: {
    mode: 'dark',
    bg: '#0A0B12',
    surface: '#14161F',
    surfaceAlt: '#1B1E2A',
    chipBg: '#1B1F2E',
    walletCardBg: '#181B26',
    border: 'rgba(255,255,255,0.07)',
    textPrimary: '#F8FAFC',
    textSecondary: '#AEB6C9',
    textMuted: '#7C8499',
    navyGradient: ['#8B5CF6', '#6366F1', '#3B82F6'],
    gradientBlue: ['#6366F1', '#3B82F6'],
    gradientPurple: ['#8B5CF6', '#6366F1'],
    aiGradient: ['#8B5CF6', '#6366F1', '#38E0F5'],
    accentBlue: '#818CF8',
    accentBlueSoft: 'rgba(129,140,248,0.14)',
    accentSky: '#38E0F5',
    accentSkySoft: 'rgba(56,224,245,0.16)',
    accentPurple: '#A78BFA',
    accentPurpleSoft: 'rgba(167,139,250,0.14)',
    green: '#34D399',
    greenSoft: 'rgba(52,211,153,0.13)',
    red: '#FB7185',
    redSoft: 'rgba(251,113,133,0.13)',
    amber: '#FBBF24',
    amberSoft: 'rgba(251,191,36,0.13)',
    tabBarBg: '#12141C',
    tabBarBorder: 'rgba(255,255,255,0.08)',
    overlay: 'rgba(0,0,0,0.6)',
    statusBar: 'light',
    cardShadow: {
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.4,
      shadowRadius: 18,
      elevation: 3,
    },
  },
};

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  // Default to light per brand direction; user can toggle to dark.
  const [mode, setMode] = useState('light');

  const value = useMemo(() => ({
    mode,
    colors: palettes[mode],
    toggleMode: () => setMode(m => (m === 'dark' ? 'light' : 'dark')),
  }), [mode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useAppTheme must be used within ThemeProvider');
  return ctx;
}
