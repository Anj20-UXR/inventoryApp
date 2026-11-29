// src/components/GildedButton.js
import React from 'react';
import { TouchableOpacity, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Gradients } from '../styles/finishes';
import GrimoireText from './GrimoireText';
import { Colors } from '../constants/theme';

export default function GildedButton({ title, onPress, style }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8} style={style}>
      <LinearGradient {...Gradients.gildedGold} style={styles.button}>
        <GrimoireText variant="label" color={Colors.ink.primary} style={styles.text}>
          {title}
        </GrimoireText>
      </LinearGradient>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    textTransform: 'uppercase',
  },
});