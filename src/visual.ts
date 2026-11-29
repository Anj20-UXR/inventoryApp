import type { CSSProperties } from 'react'
import { CATEGORIES } from './domain'

const CATEGORY_HUES = [135, 43, 211, 18, 287, 350, 180, 247, 62, 88, 7, 198, 228, 30]
export function categoryAppearance(category: string): CSSProperties {
  const index = CATEGORIES.indexOf(category)
  const hash = [...category].reduce((value, character) => value + character.charCodeAt(0), 0)
  return { '--category-hue': CATEGORY_HUES[index < 0 ? hash % CATEGORY_HUES.length : index] } as CSSProperties
}
export function shortCategory(category: string): string {
  const labels: Record<string, string> = {
    'Fruits & Vegetables': 'Produce', 'Grains & Bread': 'Grains', 'Dairy & Eggs': 'Dairy',
    'Dry Fruits & Seeds': 'Nuts & seeds', 'Meat & Fish': 'Meat & fish', 'Home toiletries': 'Home',
    'Uncategorised': 'Other',
  }
  return labels[category] ?? category
}
