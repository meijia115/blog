/**
 * 静态资源清单查询工具（纯内存，零 node:* 依赖，100% 兼容 Cloudflare Workers）
 */
export type AssetManifest = Record<string, string>;

export function resolveAsset(manifest: AssetManifest, logicalName: string): string {
  return manifest[logicalName] ?? `/dist/${logicalName}`;
}

export function resolveAssets(manifest: AssetManifest, logicalNames: string[]): string[] {
  return logicalNames
    .map((name) => manifest[name])
    .filter((v): v is string => typeof v === 'string' && v.length > 0);
}
