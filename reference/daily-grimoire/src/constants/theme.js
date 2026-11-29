// src/constants/theme.js

export const Colors = {
  vellum: {
    base: '#EDE6D2',
    aged: '#E3D9BE',
    deep: '#D6C8A4',
  },
  ink: {
    primary: '#2A2620',
    secondary: '#5B5346',
    faint: '#8A7F6A',
  },
  obsidian: {
    base: '#14110E',
    raised: '#211B15',
    line: '#3A3227',
    text: '#D7C9A0',
  },
  analog: {
    // Light Variant (Warm Paper & Sage)
    lightBase: '#F6F0E0',
    lightSurface: '#EFE6D2',
    lightBorder: '#E0D4B8',
    lightInkPrimary: '#1C1A17',
    lightInkMuted: '#5A6B5C',
    lightAccent: '#A85338',
    lightBadgeText: '#F6F0E0',

    // Dark Variant (Charcoal & Brass)
    darkBase: '#1A1714',
    darkSurface: '#24201C',
    darkBorder: '#36302A',
    darkInkPrimary: '#E6E1D8',
    darkInkMuted: '#8F9E90',
    darkAccent: '#C29B38',
    darkBadgeText: '#1A1714',
  },
  metals: {
    gold: {
      light: '#E4C988',
      base: '#C9A55C',
      deep: '#9C7A38',
    },
  },
};

export const Themes = {
  obsidian: {
    key: 'obsidian',
    name: 'Obsidian',
    base: Colors.obsidian.base,
    surface: Colors.obsidian.raised,
    textPrimary: Colors.obsidian.text,
    textSecondary: Colors.ink.faint,
    accent: Colors.metals.gold.base,
    accentText: Colors.obsidian.base,
    border: Colors.obsidian.line,
    
    // Collapsible Card Tokens
    cardBackground: Colors.obsidian.raised,
    cardBorder: Colors.obsidian.line,
    cardTitle: Colors.obsidian.text,
    cardMeta: Colors.ink.faint,
    
    // Typography
    fontTitle: 'UnifrakturCook_700Bold',
    fontSubtitle: 'SpaceMono_400Regular',
    titleTransform: 'none',
    titleSize: 26,
  },
  vellum: {
    key: 'vellum',
    name: 'Vellum',
    base: Colors.vellum.base,
    surface: Colors.vellum.aged,
    textPrimary: Colors.ink.primary,
    textSecondary: Colors.ink.secondary,
    accent: Colors.metals.gold.deep,
    accentText: '#FFFFFF',
    border: Colors.vellum.deep,
    
    // Collapsible Card Tokens
    cardBackground: Colors.vellum.aged,
    cardBorder: Colors.vellum.deep,
    cardTitle: Colors.ink.primary,
    cardMeta: Colors.ink.secondary,
    
    // Typography
    fontTitle: 'PirataOne_400Regular',
    fontSubtitle: 'Spectral_400Regular',
    titleTransform: 'none',
    titleSize: 26,
  },
  analogLight: {
    key: 'analogLight',
    name: 'Analog Light',
    base: Colors.analog.lightBase,
    surface: Colors.analog.lightSurface,
    textPrimary: Colors.analog.lightInkPrimary,
    textSecondary: Colors.analog.lightInkMuted,
    accent: Colors.analog.lightAccent,
    accentText: Colors.analog.lightBadgeText,
    border: Colors.analog.lightBorder,
    
    // Collapsible Card Tokens
    cardBackground: Colors.analog.lightSurface,
    cardBorder: Colors.analog.lightBorder,
    cardTitle: Colors.analog.lightInkPrimary,
    cardMeta: Colors.analog.lightInkMuted,
    
    // Typography
    fontTitle: 'NokiaCellphoneFC',
    fontSubtitle: 'SpaceMono_700Bold',
    titleTransform: 'uppercase',
    titleSize: 20,
  },
  analogDark: {
    key: 'analogDark',
    name: 'Analog Dark',
    base: Colors.analog.darkBase,
    surface: Colors.analog.darkSurface,
    textPrimary: Colors.analog.darkInkPrimary,
    textSecondary: Colors.analog.darkInkMuted,
    accent: Colors.analog.darkAccent,
    accentText: Colors.analog.darkBadgeText,
    border: Colors.analog.darkBorder,
    
    // Collapsible Card Tokens
    cardBackground: Colors.analog.darkSurface,
    cardBorder: Colors.analog.darkBorder,
    cardTitle: Colors.analog.darkInkPrimary,
    cardMeta: Colors.analog.darkInkMuted,
    
    // Typography
    fontTitle: 'NokiaCellphoneFC',
    fontSubtitle: 'SpaceMono_700Bold',
    titleTransform: 'uppercase',
    titleSize: 20,
  },
};

/**
 * Safely resolves a theme object from a theme prop or string key.
 * Guarantees a valid theme object is always returned.
 */
export const getTheme = (themeProp) => {
  // 1. If themeProp is already a valid theme object with required properties, use it directly
  if (typeof themeProp === 'object' && themeProp !== null && themeProp.base) {
    return themeProp;
  }

  // 2. If themeProp is a string key that exists in Themes, return that theme
  if (typeof themeProp === 'string' && Themes[themeProp]) {
    return Themes[themeProp];
  }

  // 3. Absolute fallback to obsidian if the key is missing, null, or invalid
  return Themes.obsidian;
};

export const Typography = {
  families: {
    hero: 'UnifrakturCook_700Bold',
    display: 'PirataOne_400Regular',
    serifHeader: 'CormorantGaramond_600SemiBold',
    serifHeaderMedium: 'CormorantGaramond_500Medium',
    body: 'Spectral_400Regular',
    mono: 'SpaceMono_400Regular',
    monoBold: 'SpaceMono_700Bold',
  },
  
  sizes: {
    hero: 64,
    displayTitle: 38,
    h1: 34,
    h2: 26,
    h3: 20,
    bodyLarge: 18,
    body: 16,
    bodySmall: 14,
    label: 12,
    caption: 11,
  },

  lineHeights: {
    h1: 1.18,
    h2: 1.22,
    h3: 1.28,
    bodyLarge: 1.68,
    body: 1.65,
    bodySmall: 1.60,
  },

  letterSpacing: {
    label: 0.08,
    caption: 0.06,
  },
};

// Preset text style definitions for quick spread in StyleSheet
export const TextStyles = {
  hero: {
    fontFamily: Typography.families.hero,
    fontSize: Typography.sizes.hero,
  },
  displayTitle: {
    fontFamily: Typography.families.display,
    fontSize: Typography.sizes.displayTitle,
  },
  h1: {
    fontFamily: Typography.families.serifHeader,
    fontSize: Typography.sizes.h1,
    lineHeight: Typography.sizes.h1 * Typography.lineHeights.h1,
  },
  h2: {
    fontFamily: Typography.families.serifHeader,
    fontSize: Typography.sizes.h2,
    lineHeight: Typography.sizes.h2 * Typography.lineHeights.h2,
  },
  h3: {
    fontFamily: Typography.families.serifHeaderMedium,
    fontSize: Typography.sizes.h3,
    lineHeight: Typography.sizes.h3 * Typography.lineHeights.h3,
  },
  bodyLarge: {
    fontFamily: Typography.families.body,
    fontSize: Typography.sizes.bodyLarge,
    lineHeight: Typography.sizes.bodyLarge * Typography.lineHeights.bodyLarge,
  },
  body: {
    fontFamily: Typography.families.body,
    fontSize: Typography.sizes.body,
    lineHeight: Typography.sizes.body * Typography.lineHeights.body,
  },
  bodySmall: {
    fontFamily: Typography.families.body,
    fontSize: Typography.sizes.bodySmall,
    lineHeight: Typography.sizes.bodySmall * Typography.lineHeights.bodySmall,
  },
  label: {
    fontFamily: Typography.families.monoBold,
    fontSize: Typography.sizes.label,
    letterSpacing: Typography.letterSpacing.label,
  },
  caption: {
    fontFamily: Typography.families.mono,
    fontSize: Typography.sizes.caption,
    letterSpacing: Typography.letterSpacing.caption,
  },
};

const Theme = {
  Colors,
  Typography,
  TextStyles,
  getTheme,
};

export default Theme;