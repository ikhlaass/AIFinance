// @ts-nocheck
import React from 'react';
import { TouchableOpacity, StyleSheet } from 'react-native';
import { Sun, Moon } from 'lucide-react-native';
import { useAppTheme } from '../contexts/theme-context';

export default function ThemeToggle({ style }) {
  const { mode, colors, toggleMode } = useAppTheme();

  return (
    <TouchableOpacity
      onPress={toggleMode}
      style={[styles.btn, { backgroundColor: colors.surface, borderColor: colors.border }, style]}
    >
      {mode === 'dark' ? <Moon color={colors.textSecondary} size={18} /> : <Sun color={colors.textSecondary} size={18} />}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
});
