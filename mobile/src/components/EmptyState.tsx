// @ts-nocheck
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useAppTheme } from '../contexts/theme-context';

export default function EmptyState({ icon: Icon, title, style }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.border }, colors.cardShadow, style]}>
      <View style={[styles.iconWrap, { backgroundColor: colors.chipBg }]}>
        <Icon color={colors.textMuted} size={22} />
      </View>
      <Text style={[styles.text, { color: colors.textMuted }]}>{title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 18, borderWidth: 1, paddingVertical: 36, alignItems: 'center' },
  iconWrap: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  text: { fontSize: 13, fontWeight: '600' },
});
