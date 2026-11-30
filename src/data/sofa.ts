export const SOFA = {
  name: 'Sofa nhung Glam Velvet',
  tagline: 'Sofa bọc nhung, có 5 màu. Xoay thử rồi đặt vào phòng của bạn.',
  modelUrl: '/models/sofa.glb',
  credit: 'GlamVelvetSofa © 2021 Wayfair',
  licenseName: 'CC BY 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
} as const;

export type StageTone = 'light' | 'dark';

export interface VariantMeta {
  label: string;
  swatch: string;
  /** Backdrop behind the 3D model: light fabrics get a dark stage and vice versa, so the sofa never blends in. */
  stage: StageTone;
}

/**
 * Display info for the KHR_materials_variants baked into sofa.glb.
 * Keys must match the variant names inside the GLB.
 */
export const VARIANT_META: Record<string, VariantMeta> = {
  Champagne: { label: 'Vàng kem', swatch: '#ccb799', stage: 'dark' },
  Navy: { label: 'Xanh navy', swatch: '#1e3a5f', stage: 'light' },
  Gray: { label: 'Xám ghi', swatch: '#787c82', stage: 'light' },
  Black: { label: 'Đen nhung', swatch: '#20242a', stage: 'light' },
  'Pale Pink': { label: 'Hồng phấn', swatch: '#d99aa1', stage: 'dark' },
};

export const STAGE_BACKGROUND: Record<StageTone, string> = {
  light: 'radial-gradient(circle at 50% 40%, #ffffff 0%, #e4e8ec 100%)',
  dark: 'radial-gradient(circle at 50% 40%, #3a424a 0%, #1b2026 100%)',
};

export function getVariantMeta(variant: string): VariantMeta {
  return VARIANT_META[variant] ?? { label: variant, swatch: '#71717a', stage: 'light' };
}
