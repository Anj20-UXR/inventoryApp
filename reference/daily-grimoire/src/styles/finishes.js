// src/styles/finishes.js
import { Colors } from '../constants/theme';

/**
 * Material Finishes & Gradients
 * Pass these props directly into <LinearGradient {...Gradients.gildedGold} />
 */
export const Gradients = {
  // Metallic Finishes
  gildedGold: {
    colors: [Colors.metals.gold.light, Colors.metals.gold.base, Colors.metals.gold.deep],
    start: { x: 0, y: 0 },
    end: { x: 1, y: 1 },
  },
  chromeSilver: {
    colors: [Colors.metals.silver.light, Colors.metals.silver.base, Colors.metals.silver.shadow],
    start: { x: 0, y: 0 },
    end: { x: 1, y: 1 },
  },

  // Jewel Gradients
  oxbloodDepth: {
    colors: [Colors.jewels.oxblood.base, Colors.jewels.oxblood.deep],
    start: { x: 0.5, y: 0 },
    end: { x: 0.5, y: 1 },
  },
  lapisNight: {
    colors: ['#3A5A90', Colors.jewels.lapis, '#1A2A47'],
    start: { x: 0, y: 0 },
    end: { x: 1, y: 1 },
  },
  forestMould: {
    colors: ['#3E5C47', Colors.jewels.forest, '#1B2C21'],
    start: { x: 0, y: 0 },
    end: { x: 1, y: 1 },
  },

  // Surface Overlays
  vellumAged: {
    colors: [Colors.vellum.base, Colors.vellum.aged, Colors.vellum.deep],
    start: { x: 0, y: 0 },
    end: { x: 1, y: 1 },
  },
  obsidianDepth: {
    colors: [Colors.obsidian.raised, Colors.obsidian.base],
    start: { x: 0, y: 0 },
    end: { x: 0, y: 1 },
  },
};

/**
 * Reusable Border & Surface Finish Styles
 */
export const SurfaceStyles = {
  // Light Mode Vellum Surface
  vellumCard: {
    backgroundColor: Colors.vellum.base,
    borderColor: Colors.vellum.deep,
    borderWidth: 1,
  },
  // Dark Mode Obsidian Surface
  obsidianCard: {
    backgroundColor: Colors.obsidian.raised,
    borderColor: Colors.obsidian.line,
    borderWidth: 1,
  },
  // Metallic Accents
  goldBorder: {
    borderColor: Colors.metals.gold.base,
    borderWidth: 1,
  },
  silverBorder: {
    borderColor: Colors.metals.silver.base,
    borderWidth: 1,
  },
};

const Finishes = {
  Gradients,
  SurfaceStyles,
};

export default Finishes;