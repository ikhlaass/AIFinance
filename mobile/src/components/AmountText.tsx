// @ts-nocheck
import React from 'react';
import { Text } from 'react-native';
import { fitFontSize } from '../utils/format';

// Renders an amount with a font size derived deterministically from its
// length, so two cards showing "Rp 850.000" and "Rp 12.450.000" always
// look consistent instead of jittering based on adjustsFontSizeToFit.
export default function AmountText({ children, size, style, ...rest }) {
  const text = typeof children === 'string' ? children : String(children ?? '');
  return (
    <Text numberOfLines={1} style={[style, { fontSize: fitFontSize(text, size) }]} {...rest}>
      {text}
    </Text>
  );
}
