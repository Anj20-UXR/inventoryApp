// src/components/DecorativeDivider.js
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function DecorativeDivider({ theme }) {
  return (
    <View style={styles.dividerContainer}>
      <Text style={[
        styles.dividerText, 
        { 
          color: theme.accent, 
          fontFamily: theme.fontSubtitle 
        }
      ]}>
        ✦   ⁕   ✦   ⁕   ✦
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  dividerContainer: {
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dividerText: {
    fontSize: 13,
    letterSpacing: 3,
    opacity: 0.8,
  },
});