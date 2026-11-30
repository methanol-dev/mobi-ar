export const SOFA = {
  name: 'Sofa nhung Glam Velvet',
  tagline: 'Sofa bọc nhung, có 5 màu. Xoay thử rồi đặt vào phòng của bạn.',
  modelUrl: '/models/sofa.glb',
  credit: 'GlamVelvetSofa © 2021 Wayfair',
  licenseName: 'CC BY 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
} as const;

export interface VariantMeta {
  label: string;
  swatch: string;
}

/**
 * Display info for the KHR_materials_variants baked into sofa.glb.
 * Keys must match the variant names inside the GLB.
 */
export const VARIANT_META: Record<string, VariantMeta> = {
  Champagne: { label: 'Vàng kem', swatch: '#ccb799' },
  Navy: { label: 'Xanh navy', swatch: '#1e3a5f' },
  Gray: { label: 'Xám ghi', swatch: '#787c82' },
  Black: { label: 'Đen nhung', swatch: '#20242a' },
  'Pale Pink': { label: 'Hồng phấn', swatch: '#d99aa1' },
};

export function getVariantMeta(variant: string): VariantMeta {
  return VARIANT_META[variant] ?? { label: variant, swatch: '#71717a' };
}
