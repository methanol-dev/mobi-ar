import type { Model } from '@google/model-viewer/lib/features/scene-graph/model.js';
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'three/examples/jsm/libs/fflate.module.js';

interface NamedBlock {
  name: string;
  /** Start index of the header line in the parent text. */
  start: number;
  /** End index right after the closing brace `}`. */
  end: number;
  /** Index of the opening brace `{`. */
  openBrace: number;
  body: string;
}

interface ActiveMaterialInfo {
  baseColor: [number, number, number];
  roughness: number | null;
  metallic: number | null;
  sheenColor: [number, number, number] | null;
  sheenRoughness: number;
  specularColor: [number, number, number] | null;
}

interface Transform2dSpec {
  shader: NamedBlock;
  inConnect: string;
  rotationDeg: number;
  scale: [number, number];
  translation: [number, number];
}

const IDENTITY_EPSILON = 1e-3;
const MATCH_TOLERANCE = 0.025;
/** Representative viewing angle for velvet/cloth cushions when approximating KHR_materials_sheen in USDZ. */
const SHEEN_AVG_DOT_NV = 0.36;

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function iblSheenBrdf(dotNv: number, roughness: number): number {
  const r = Math.max(0.0001, Math.min(1, roughness));
  const r2 = r * r;
  const rInv = 1 / (r + 0.1);
  const a = -1.9362 + 1.0678 * r + 0.4573 * r2 - 0.8469 * rInv;
  const b = -0.6014 + 0.5538 * r - 0.467 * r2 - 0.1255 * rInv;
  return clamp01(Math.exp(a * dotNv + b));
}

function computeSheenCompensatedColor(mat: ActiveMaterialInfo): [number, number, number] | null {
  if (!mat.sheenColor) return null;
  const maxSheen = Math.max(mat.sheenColor[0], mat.sheenColor[1], mat.sheenColor[2]);
  if (maxSheen <= 0.001) return null;

  const albedo = iblSheenBrdf(SHEEN_AVG_DOT_NV, mat.sheenRoughness);
  const energyComp = 1 - maxSheen * albedo;
  const spec = mat.specularColor ?? [0, 0, 0];

  return [
    clamp01(mat.baseColor[0] * energyComp + mat.sheenColor[0] * albedo + spec[0] * 0.03),
    clamp01(mat.baseColor[1] * energyComp + mat.sheenColor[1] * albedo + spec[1] * 0.03),
    clamp01(mat.baseColor[2] * energyComp + mat.sheenColor[2] * albedo + spec[2] * 0.03),
  ];
}

function safeRead<T>(getter: () => T): T | null {
  try {
    return getter();
  } catch {
    return null;
  }
}

function readActiveMaterials(model?: Model): ActiveMaterialInfo[] {
  if (!model?.materials) return [];
  const list: ActiveMaterialInfo[] = [];

  for (const m of model.materials) {
    if (!m.isActive || !m.isLoaded) continue;
    const base = safeRead(() => m.pbrMetallicRoughness.baseColorFactor);
    if (!base) continue;

    const sheen = safeRead(() => m.sheenColorFactor);
    const sheenRough = safeRead(() => m.sheenRoughnessFactor);
    const spec = safeRead(() => m.specularColorFactor);

    list.push({
      baseColor: [base[0] ?? 1, base[1] ?? 1, base[2] ?? 1],
      roughness: safeRead(() => m.pbrMetallicRoughness.roughnessFactor),
      metallic: safeRead(() => m.pbrMetallicRoughness.metallicFactor),
      sheenColor: sheen ? [sheen[0] ?? 0, sheen[1] ?? 0, sheen[2] ?? 0] : null,
      sheenRoughness: typeof sheenRough === 'number' ? sheenRough : 0.5,
      specularColor: spec ? [spec[0] ?? 0, spec[1] ?? 0, spec[2] ?? 0] : null,
    });
  }

  return list;
}

/** Find brace-matched `def <Type> "<Name>" { ... }` blocks at any nesting level inside `source`. */
function extractNamedBlocks(source: string, defKind: 'Material' | 'Shader'): NamedBlock[] {
  const blocks: NamedBlock[] = [];
  const headerRe = new RegExp(`^[ \\t]*def\\s+${defKind}\\s+"([^"]+)"`, 'gm');
  let match: RegExpExecArray | null;

  while ((match = headerRe.exec(source)) !== null) {
    const start = match.index;
    const openBrace = source.indexOf('{', headerRe.lastIndex);
    if (openBrace === -1) break;

    let depth = 1;
    let cursor = openBrace + 1;
    let inString = false;

    while (cursor < source.length && depth > 0) {
      const ch = source[cursor];
      if (ch === '"' && source[cursor - 1] !== '\\') {
        inString = !inString;
      } else if (!inString) {
        if (ch === '{') depth++;
        else if (ch === '}') depth--;
      }
      cursor++;
    }

    if (depth === 0) {
      const end = cursor;
      blocks.push({
        name: match[1],
        start,
        end,
        openBrace,
        body: source.slice(openBrace + 1, end - 1),
      });
      headerRe.lastIndex = end;
    }
  }

  return blocks;
}

function readFloatProp(body: string, prop: string): number | null {
  const re = new RegExp(`${prop}\\s*=\\s*([-+]?\\d*\\.?\\d+(?:[eE][-+]?\\d+)?)`);
  const m = re.exec(body);
  return m ? Number(m[1]) : null;
}

function readTupleProp(body: string, prop: string): number[] | null {
  const re = new RegExp(`${prop}\\s*=\\s*\\(([^)]+)\\)`);
  const m = re.exec(body);
  if (!m) return null;
  const nums = m[1].split(',').map((s) => Number(s.trim()));
  return nums.every(Number.isFinite) ? nums : null;
}

function readStringOrPathProp(body: string, prop: string): string | null {
  const re = new RegExp(`${prop}\\s*=\\s*(?:"([^"]*)"|<([^>]*)>|@([^@]*)@)`);
  const m = re.exec(body);
  return m ? (m[1] ?? m[2] ?? m[3] ?? null) : null;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function applySpans(source: string, edits: Array<{ start: number; end: number; text: string }>): string {
  const sorted = [...edits].sort((a, b) => b.start - a.start);
  let out = source;
  for (const edit of sorted) {
    out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
  }
  return out;
}

function formatNum(value: number): string {
  return Number(value.toFixed(6)).toString();
}

function matchMaterialToActive(
  matBody: string,
  candidates: ActiveMaterialInfo[],
  usedIndices: Set<number>
): number | null {
  const shaders = extractNamedBlocks(matBody, 'Shader');
  const preview = shaders.find((s) => s.name === 'PreviewSurface');
  if (!preview) return null;

  let usdDiffuse = readTupleProp(preview.body, 'color3f inputs:diffuseColor');
  if (!usdDiffuse) {
    const diffuseTex = shaders.find((s) => s.name.endsWith('_diffuse'));
    usdDiffuse = diffuseTex ? readTupleProp(diffuseTex.body, 'float4 inputs:scale') : [1, 1, 1];
  }
  const usdRough = readFloatProp(preview.body, 'float inputs:roughness');
  const usdMetal = readFloatProp(preview.body, 'float inputs:metallic');

  if (!usdDiffuse || usdDiffuse.length < 3) return null;

  let bestIdx: number | null = null;
  let bestScore = Infinity;

  candidates.forEach((cand, idx) => {
    if (usedIndices.has(idx)) return;
    const colorDiff =
      Math.abs(cand.baseColor[0] - usdDiffuse[0]) +
      Math.abs(cand.baseColor[1] - usdDiffuse[1]) +
      Math.abs(cand.baseColor[2] - usdDiffuse[2]);
    if (colorDiff > MATCH_TOLERANCE * 3) return;

    const roughDiff =
      usdRough !== null && cand.roughness !== null ? Math.abs(cand.roughness - usdRough) : 0;
    const metalDiff =
      usdMetal !== null && cand.metallic !== null ? Math.abs(cand.metallic - usdMetal) : 0;
    const score = colorDiff + roughDiff * 0.5 + metalDiff * 0.5;

    if (score < bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  });

  return bestIdx;
}

async function decodePngToDrawable(pngBytes: Uint8Array): Promise<ImageBitmap | HTMLImageElement> {
  const copy = new Uint8Array(pngBytes.length);
  copy.set(pngBytes);
  const blob = new Blob([copy.buffer], { type: 'image/png' });

  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(blob);
    } catch {
      // Fall through to HTMLImageElement
    }
  }

  const url = URL.createObjectURL(blob);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Failed to decode PNG'));
      img.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function canvasToPngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png', 1));
  if (!blob) throw new Error('Canvas toBlob failed');
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Bake `UsdTransform2d` tiling and rotation directly into a standalone PNG so Quick Look
 * needs no `UsdTransform2d` nodes (avoids Apple RealityKit's single-Transform2d-per-material bug).
 */
async function bakeTransformedPng(
  pngBytes: Uint8Array,
  spec: Transform2dSpec,
  wrapS: string,
  wrapT: string,
  isNormalMap: boolean
): Promise<Uint8Array> {
  const source = await decodePngToDrawable(pngBytes);
  try {
    const srcW = source.width;
    const srcH = source.height;
    const sx = Math.abs(spec.scale[0]) > 1e-4 ? spec.scale[0] : 1;
    const sy = Math.abs(spec.scale[1]) > 1e-4 ? spec.scale[1] : 1;
    const isRepeated = Math.abs(sx) >= 1.5 || Math.abs(sy) >= 1.5;
    // Cap high-frequency repeated micro-textures (e.g. 5x5 velvet fuzz) at 512px to keep USDZ fast on mobile LTE
    const maxDim = isRepeated ? 512 : 1024;
    const downScale = Math.min(1, maxDim / Math.max(srcW, srcH));
    const width = Math.max(64, Math.round(srcW * downScale));
    const height = Math.max(64, Math.round(srcH * downScale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');

    const repetition = wrapS === 'clamp' && wrapT === 'clamp' ? 'no-repeat' : 'repeat';
    const pattern = ctx.createPattern(source, repetition);

    if (pattern && typeof pattern.setTransform === 'function') {
      const matrix = new DOMMatrix()
        .translate(width / 2, height / 2)
        .rotate(spec.rotationDeg)
        .scale(width / (srcW * sx), height / (srcH * sy));

      if (Math.abs(sx - 1) < IDENTITY_EPSILON && Math.abs(sy - 1) < IDENTITY_EPSILON && Math.abs(spec.rotationDeg) < 0.05) {
        matrix.translate(-spec.translation[0] * srcW, spec.translation[1] * srcH);
      }

      matrix.translate(-srcW / 2, -srcH / 2);
      pattern.setTransform(matrix);
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, width, height);
    } else {
      ctx.drawImage(source, 0, 0, width, height);
    }

    if (isNormalMap && Math.abs(spec.rotationDeg) > 0.1) {
      const rad = (spec.rotationDeg * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const imageData = ctx.getImageData(0, 0, width, height);
      const data = imageData.data;

      for (let i = 0; i < data.length; i += 4) {
        const nx = (data[i] / 255) * 2 - 1;
        const ny = (data[i + 1] / 255) * 2 - 1;
        const rnx = nx * cos - ny * sin;
        const rny = nx * sin + ny * cos;
        data[i] = Math.max(0, Math.min(255, Math.round((rnx * 0.5 + 0.5) * 255)));
        data[i + 1] = Math.max(0, Math.min(255, Math.round((rny * 0.5 + 0.5) * 255)));
      }
      ctx.putImageData(imageData, 0, 0);
    }

    return await canvasToPngBytes(canvas);
  } finally {
    if ('close' in source && typeof source.close === 'function') {
      source.close();
    }
  }
}

function isIdentityTransform(spec: Transform2dSpec): boolean {
  return (
    Math.abs(spec.rotationDeg) < 0.05 &&
    Math.abs(spec.scale[0] - 1) < IDENTITY_EPSILON &&
    Math.abs(spec.scale[1] - 1) < IDENTITY_EPSILON &&
    Math.abs(spec.translation[0]) < IDENTITY_EPSILON &&
    Math.abs(spec.translation[1]) < IDENTITY_EPSILON
  );
}

/**
 * Package USDZ files uncompressed (`level: 0`) with `model.usda` first and every payload
 * offset aligned to a 64-byte boundary as required by Apple AR Quick Look.
 */
function buildAlignedUsdzZip(files: Record<string, Uint8Array>): Uint8Array {
  const sortedNames = Object.keys(files).sort((a, b) => (a === 'model.usda' ? -1 : b === 'model.usda' ? 1 : 0));
  const entries: Zippable = {};
  let offset = 0;

  for (const name of sortedNames) {
    const data = files[name];
    const nameLen = strToU8(name).length;
    const minHeaderEnd = offset + 30 + nameLen;

    if (minHeaderEnd % 64 === 0) {
      entries[name] = data;
      offset = minHeaderEnd + data.length;
    } else {
      const withExtraHeader = minHeaderEnd + 4;
      const padLen = (64 - (withExtraHeader % 64)) % 64;
      entries[name] = [data, { extra: { 12345: new Uint8Array(padLen) } }];
      offset = withExtraHeader + padLen + data.length;
    }
  }

  return zipSync(entries, { level: 0 });
}

async function patchMaterialBlock(
  matBlock: NamedBlock,
  activeMaterials: ActiveMaterialInfo[],
  usedActiveIndices: Set<number>,
  files: Record<string, Uint8Array>
): Promise<string> {
  let body = matBlock.body;

  // 1. Transfer glTF KHR_materials_sheen colors into diffuseColor / diffuse scale so dark velvet doesn't turn black in Quick Look
  const matchedIdx = matchMaterialToActive(body, activeMaterials, usedActiveIndices);
  if (matchedIdx !== null) {
    usedActiveIndices.add(matchedIdx);
    const adjusted = computeSheenCompensatedColor(activeMaterials[matchedIdx]);
    if (adjusted) {
      const shaders = extractNamedBlocks(body, 'Shader');
      const preview = shaders.find((s) => s.name === 'PreviewSurface');
      const tupleText = `(${formatNum(adjusted[0])}, ${formatNum(adjusted[1])}, ${formatNum(adjusted[2])})`;
      const edits: Array<{ start: number; end: number; text: string }> = [];

      if (preview && /color3f\s+inputs:diffuseColor\s*=\s*\([^)]+\)/.test(preview.body)) {
        const patchedPreview = preview.body.replace(
          /(color3f\s+inputs:diffuseColor\s*=\s*)\([^)]+\)/,
          `$1${tupleText}`
        );
        edits.push({ start: preview.openBrace + 1, end: preview.end - 1, text: patchedPreview });
      } else {
        const diffuseTex = shaders.find((s) => s.name.endsWith('_diffuse'));
        if (diffuseTex && /float4\s+inputs:scale\s*=\s*\([^)]+\)/.test(diffuseTex.body)) {
          const patchedDiffuse = diffuseTex.body.replace(
            /(float4\s+inputs:scale\s*=\s*)\([^)]+\)/,
            `$1(${formatNum(adjusted[0])}, ${formatNum(adjusted[1])}, ${formatNum(adjusted[2])}, 1.0)`
          );
          edits.push({ start: diffuseTex.openBrace + 1, end: diffuseTex.end - 1, text: patchedDiffuse });
        }
      }

      if (edits.length > 0) {
        body = applySpans(body, edits);
      }
    }
  }

  // 2. Eliminate UsdTransform2d shaders so Apple Quick Look never applies normal tiling onto AO / diffuse textures
  const shaders = extractNamedBlocks(body, 'Shader');
  const textureShaders = shaders.filter((s) => s.name.startsWith('Texture_'));
  const transformSpecs: Transform2dSpec[] = [];

  for (const s of shaders) {
    if (!s.name.startsWith('Transform2d_')) continue;
    const inConnect = readStringOrPathProp(s.body, 'float2 inputs:in\\.connect');
    const rotationDeg = readFloatProp(s.body, 'float inputs:rotation') ?? 0;
    const scale = readTupleProp(s.body, 'float2 inputs:scale') ?? [1, 1];
    const translation = readTupleProp(s.body, 'float2 inputs:translation') ?? [0, 0];
    if (!inConnect) continue;
    transformSpecs.push({
      shader: s,
      inConnect,
      rotationDeg,
      scale: [scale[0] ?? 1, scale[1] ?? 1],
      translation: [translation[0] ?? 0, translation[1] ?? 0],
    });
  }

  if (transformSpecs.length === 0) return body;

  const hasMultipleTextures = textureShaders.length > 1;
  const edits: Array<{ start: number; end: number; text: string }> = [];

  for (const spec of transformSpecs) {
    const slot = spec.shader.name.slice('Transform2d_'.length);
    const isIdentity = isIdentityTransform(spec);
    const mustBypass = isIdentity || slot === 'normal' || hasMultipleTextures;
    if (!mustBypass) continue;

    // Remove Transform2d node from material body
    let removeStart = spec.shader.start;
    while (removeStart > 0 && (body[removeStart - 1] === '\n' || body[removeStart - 1] === '\r')) {
      removeStart--;
    }
    edits.push({ start: removeStart, end: spec.shader.end, text: '' });

    // Rewire every texture referencing this Transform2d straight to PrimvarReader (baking non-identity transforms into a tiled PNG)
    const targetRef = `/Materials/${matBlock.name}/${spec.shader.name}.outputs:result`;
    for (const tex of textureShaders) {
      const stConnect = readStringOrPathProp(tex.body, 'float2 inputs:st\\.connect');
      if (stConnect !== targetRef) continue;

      let patchedTexBody = tex.body.replace(
        new RegExp(`(float2\\s+inputs:st\\.connect\\s*=\\s*)<${escapeRegExp(targetRef)}>`),
        `$1<${spec.inConnect}>`
      );

      if (!isIdentity) {
        const assetPath = readStringOrPathProp(tex.body, 'asset inputs:file');
        const pngBytes = assetPath ? files[assetPath] : undefined;
        if (pngBytes) {
          const wrapS = readStringOrPathProp(tex.body, 'token inputs:wrapS') ?? 'repeat';
          const wrapT = readStringOrPathProp(tex.body, 'token inputs:wrapT') ?? 'repeat';
          const bakedBytes = await bakeTransformedPng(pngBytes, spec, wrapS, wrapT, slot === 'normal');
          const bakedPath = `textures/Baked_${matBlock.name}_${slot}.png`;
          files[bakedPath] = bakedBytes;
          patchedTexBody = patchedTexBody.replace(
            /(asset\s+inputs:file\s*=\s*)@[^@]+@/,
            `$1@${bakedPath}@`
          );
        }
      }

      edits.push({ start: tex.openBrace + 1, end: tex.end - 1, text: patchedTexBody });
    }
  }

  return edits.length > 0 ? applySpans(body, edits) : body;
}

/**
 * Post-process `<model-viewer>`'s auto-generated USDZ for iOS AR Quick Look:
 * fixes Apple RealityKit's single-`UsdTransform2d` material collision and transfers
 * `KHR_materials_sheen` velvet colors into `UsdPreviewSurface.diffuseColor`.
 */
export async function patchUsdzBlobUrl(rawBlobUrl: string, model?: Model): Promise<string> {
  const response = await fetch(rawBlobUrl);
  const rawBytes = new Uint8Array(await response.arrayBuffer());
  const files = unzipSync(rawBytes);
  const usdaBytes = files['model.usda'];
  if (!usdaBytes) return rawBlobUrl;

  let modelUsda = strFromU8(usdaBytes);
  const materialBlocks = extractNamedBlocks(modelUsda, 'Material');
  if (materialBlocks.length === 0) return rawBlobUrl;

  const activeMaterials = readActiveMaterials(model);
  const usedActiveIndices = new Set<number>();
  const edits: Array<{ start: number; end: number; text: string }> = [];

  for (const matBlock of materialBlocks) {
    const patchedBody = await patchMaterialBlock(matBlock, activeMaterials, usedActiveIndices, files);
    if (patchedBody !== matBlock.body) {
      edits.push({ start: matBlock.openBrace + 1, end: matBlock.end - 1, text: patchedBody });
    }
  }

  if (edits.length === 0) {
    return rawBlobUrl;
  }

  modelUsda = applySpans(modelUsda, edits);
  files['model.usda'] = strToU8(modelUsda);

  // Drop unreferenced PNGs (e.g. unbaked 3 MB normal map) so mobile LTE Quick Look opens faster
  for (const filename of Object.keys(files)) {
    if (filename.startsWith('textures/') && !modelUsda.includes(`@${filename}@`)) {
      delete files[filename];
    }
  }

  const alignedZip = buildAlignedUsdzZip(files);
  const patchedCopy = new Uint8Array(alignedZip.length);
  patchedCopy.set(alignedZip);
  const patchedBlob = new Blob([patchedCopy.buffer], { type: 'model/vnd.usdz+zip' });
  const patchedUrl = URL.createObjectURL(patchedBlob);
  URL.revokeObjectURL(rawBlobUrl);
  return patchedUrl;
}
