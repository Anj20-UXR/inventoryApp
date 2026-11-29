// src/components/GrimoireText.js
import React from 'react';
import { Text as RNText } from 'react-native'; // <-- Changed 'react' to 'react-native'
import { TextStyles, Colors } from '../constants/theme';

export default function GrimoireText({
  variant = 'body',
  color,
  style,
  children,
  ...props
}) {
  const selectedStyle = TextStyles[variant] || TextStyles.body;
  const defaultColor = color || Colors.ink.primary;

  return (
    <RNText style={[selectedStyle, { color: defaultColor }, style]} {...props}>
      {children}
    </RNText>
  );
}