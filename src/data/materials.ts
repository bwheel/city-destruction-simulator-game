// §4.1 the rule of three. Pure data.

export type MaterialId = 'wood' | 'glass' | 'metal';
export type ObjectMaterial = MaterialId | 'protected' | 'scenery';
export type Family = 'laser' | 'rail' | 'rocket';

export interface MaterialDef {
  id: MaterialId;
  /** weapon family that beats this material */
  beatenBy: Family;
  colors: readonly string[];
  patternColor: string;
}

export const MATERIALS: Record<MaterialId, MaterialDef> = {
  wood: { id: 'wood', beatenBy: 'laser', colors: ['#F4A259', '#E07A2F', '#FFC380'], patternColor: '#C8632A' },
  glass: { id: 'glass', beatenBy: 'rail', colors: ['#5BC8F5', '#8EDCFF', '#2E9BE0'], patternColor: '#FFFFFF' },
  metal: { id: 'metal', beatenBy: 'rocket', colors: ['#B8C2CC', '#8E9AA8', '#DDE3EA'], patternColor: '#FFD23F' },
};

export const FAMILY_ORDER: readonly Family[] = ['laser', 'rail', 'rocket'];

export const FAMILY_COLOR: Record<Family, string> = {
  laser: '#FF8C1A',
  rail: '#2E9BE0',
  rocket: '#B8C2CC',
};

/** the material each family beats */
export const FAMILY_BEATS: Record<Family, MaterialId> = {
  laser: 'wood',
  rail: 'glass',
  rocket: 'metal',
};

export const FAMILY_VOICE: Record<Family, string> = {
  laser: 'Try orange!',
  rail: 'Try blue!',
  rocket: 'Try silver!',
};
