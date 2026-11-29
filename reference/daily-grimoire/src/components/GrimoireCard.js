// src/components/GrimoireCard.js
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function GrimoireCard({ theme }) {
  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <Text style={[
        styles.title, 
        { 
          color: theme.textPrimary, 
          fontFamily: theme.fontTitle,
          fontSize: theme.titleSize || 26,
          textTransform: theme.titleTransform || 'none'
        }
      ]}>
        Daily Grimoire
      </Text>
      
      <Text style={[
        styles.subtitle, 
        { 
          color: theme.textSecondary, 
          fontFamily: theme.fontSubtitle 
        }
      ]}>
        ENTRY #001 · SAGE TEXT TOKEN
      </Text>

      <View style={[styles.accentBadge, { backgroundColor: theme.accent }]}>
        <Text style={[
          styles.badgeText, 
          { 
            color: theme.accentText || '#FFFFFF', 
            fontFamily: theme.fontSubtitle 
          }
        ]}>
          ACCENT BADGE
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    padding: 24,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  title: {
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 12,
    letterSpacing: 1,
    marginBottom: 16,
  },
  accentBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 11,
    letterSpacing: 0.5,
  },
});