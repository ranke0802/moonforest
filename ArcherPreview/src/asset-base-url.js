// Optional external CDN/R2 asset base URL resolver (e.g. Cloudflare R2).
// When unconfigured (default GitHub Pages / local dev), all URLs keep their
// existing document-relative paths untouched.

const IMMUTABLE_ASSET_PATH=/(?:^|\/)assets\/(?:content|bundles)\/[A-Za-z0-9._-]+$/;

export function resolveAssetBaseUrl({view=globalThis.window,doc=globalThis.document}={}){
  const raw=view?.__MOONFOREST_ASSET_BASE__
    ??doc?.querySelector?.('meta[name="moonforest-asset-base"]')?.getAttribute?.('content')
    ??'';
  const trimmed=String(raw??'').trim();
  if(!trimmed)return null;
  try{
    const parsed=new URL(trimmed.endsWith('/')?trimmed:trimmed+'/');
    const local=parsed.hostname==='localhost'||parsed.hostname==='127.0.0.1';
    if(parsed.protocol!=='https:'&&!(local&&parsed.protocol==='http:'))return null;
    return parsed.href;
  }catch{return null;}
}

export function resolveImmutableAssetUrl(relativePath,documentBase,assetBase=resolveAssetBaseUrl()){
  const path=String(relativePath??'');
  if(!assetBase||path.includes('..')||!IMMUTABLE_ASSET_PATH.test(path))return new URL(path,documentBase).href;
  const idx=path.indexOf('assets/');
  const clean=idx>=0?path.slice(idx):`assets/${path.replace(/^\.?\//,'')}`;
  return new URL(clean,assetBase).href;
}
