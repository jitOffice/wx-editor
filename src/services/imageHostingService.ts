import { getImageHostingConfig, hasImageHostingConfig } from '@/services/runtimeConfig';

export type ImageUploadProvider = 'imgbb' | 'custom' | 'local';

export interface ImageUploadResult {
  url: string;
  provider: ImageUploadProvider;
  isPersistent: boolean;
}

export interface ImageUploadOptions {
  allowLocalFallback?: boolean;
}

export interface HostedImageHtmlResult {
  html: string;
  uploadedCount: number;
}

const maxImageSize = 20 * 1024 * 1024;

export async function uploadEditorImage(file: File, options: ImageUploadOptions = {}): Promise<ImageUploadResult> {
  const allowLocalFallback = options.allowLocalFallback ?? true;
  validateImageFile(file);

  const config = getImageHostingConfig();
  if (!hasImageHostingConfig(config)) {
    if (!allowLocalFallback) throw new Error('请先在右侧“配置”中填写图床信息，系统会把本地图片上传为公众号可显示的 https 图片后再复制。');
    return createLocalImageResult(file);
  }

  const providers = getConfiguredUploadProviders(config);
  let lastUploadError: unknown;

  for (const provider of providers) {
    try {
      if (provider === 'custom' && config.customEndpoint) {
        const url = await uploadToCustomEndpoint(file, config.customEndpoint, config.customField);
        return { url, provider: 'custom', isPersistent: true };
      }
      if (provider === 'imgbb' && config.imgbbApiKey) {
        const url = await uploadToImgBB(file, config.imgbbApiKey);
        return { url, provider: 'imgbb', isPersistent: true };
      }
    } catch (error) {
      lastUploadError = error;
      console.warn(`${provider === 'custom' ? '自定义图床' : 'ImgBB'}上传失败。`, error);
    }
  }

  if (!allowLocalFallback) {
    if (lastUploadError instanceof Error) throw lastUploadError;
    throw new Error('请先在右侧“配置”中填写图床信息，系统会把本地图片上传为公众号可显示的 https 图片后再复制。');
  }

  return createLocalImageResult(file);
}

function getConfiguredUploadProviders(config: ReturnType<typeof getImageHostingConfig>): Array<'custom' | 'imgbb'> {
  const providers = config.provider === 'custom' ? ['custom', 'imgbb'] as const : ['imgbb', 'custom'] as const;
  return providers.filter((provider) => provider === 'custom' ? Boolean(config.customEndpoint) : Boolean(config.imgbbApiKey));
}

async function createLocalImageResult(file: File): Promise<ImageUploadResult> {
  return {
    url: await fileToDataUrl(file),
    provider: 'local',
    isPersistent: false
  };
}

export async function ensureWechatImagesHosted(html: string): Promise<HostedImageHtmlResult> {
  const template = document.createElement('template');
  template.innerHTML = html;
  const localImages = Array.from(template.content.querySelectorAll<HTMLImageElement>('img')).filter((image) => isLocalImageSrc(image.getAttribute('src') ?? ''));

  if (localImages.length === 0) return { html, uploadedCount: 0 };
  if (!hasImageHostingConfig()) {
    throw new Error('检测到本地图片。请先配置 ImgBB API Key 或自定义图床接口，复制前会自动上传图片，确保公众号可正常显示。');
  }

  for (const [index, image] of localImages.entries()) {
    const src = image.getAttribute('src') ?? '';
    const file = await localImageSrcToFile(src, image.getAttribute('alt') || `wechat-image-${index + 1}.png`);
    const result = await uploadEditorImage(file, { allowLocalFallback: false });
    image.setAttribute('src', result.url);
    image.removeAttribute('width');
    image.removeAttribute('height');
    image.setAttribute('style', mergeStyle(image.getAttribute('style'), 'max-width: 100%; height: auto; display: block; margin: 12px auto;'));
  }

  return { html: template.innerHTML, uploadedCount: localImages.length };
}

export function hasLocalImagesInHtml(html: string): boolean {
  const template = document.createElement('template');
  template.innerHTML = html;
  return Array.from(template.content.querySelectorAll<HTMLImageElement>('img')).some((image) => isLocalImageSrc(image.getAttribute('src') ?? ''));
}

function validateImageFile(file: File): void {
  if (!file.type.startsWith('image/')) {
    throw new Error('请选择图片文件。');
  }
  if (file.size > maxImageSize) {
    throw new Error('图片大小不能超过 20MB，请压缩后再上传。');
  }
}

async function uploadToCustomEndpoint(file: File, endpoint: string, field: string): Promise<string> {
  const formData = new FormData();
  formData.append(field || 'file', file, file.name || `wx-image-${Date.now()}.png`);

  const response = await fetch(endpoint, {
    method: 'POST',
    body: formData
  });

  if (!response.ok) {
    throw new Error(`自定义图床上传失败：${response.status}`);
  }

  const payload = await response.json();
  return readUrlFromPayload(payload);
}

async function uploadToImgBB(file: File, apiKey: string): Promise<string> {
  const formData = new FormData();
  formData.append('image', file, file.name || `wx-image-${Date.now()}.png`);

  const response = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    body: formData
  });

  if (!response.ok) {
    throw new Error(`ImgBB 上传失败：${response.status}`);
  }

  const payload = await response.json();
  return readUrlFromPayload(payload);
}

function readUrlFromPayload(payload: unknown): string {
  const url = findUrl(payload);
  if (!url) throw new Error('图床响应中没有可用图片 URL。');
  return url;
}

function findUrl(value: unknown): string | undefined {
  if (typeof value === 'string' && /^https?:\/\//i.test(value)) return value;
  if (!value || typeof value !== 'object') return undefined;

  const record = value as Record<string, unknown>;
  const directUrl = [record.url, record.display_url, record.imageUrl, record.src].find((item) => typeof item === 'string' && /^https?:\/\//i.test(item));
  if (typeof directUrl === 'string') return directUrl;

  for (const nested of Object.values(record)) {
    const nestedUrl = findUrl(nested);
    if (nestedUrl) return nestedUrl;
  }

  return undefined;
}

function localImageSrcToFile(src: string, fallbackName: string): Promise<File> {
  if (src.startsWith('data:')) return dataUrlToFile(src, fallbackName);
  return fetch(src)
    .then((response) => response.blob())
    .then((blob) => new File([blob], fallbackName, { type: blob.type || 'image/png' }));
}

function dataUrlToFile(dataUrl: string, fallbackName: string): Promise<File> {
  const [header, data = ''] = dataUrl.split(',');
  const mime = header.match(/^data:([^;]+);base64$/)?.[1] ?? 'image/png';
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return Promise.resolve(new File([bytes], fallbackName, { type: mime }));
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('图片读取失败'));
    reader.readAsDataURL(file);
  });
}

function isLocalImageSrc(src: string): boolean {
  const value = src.trim().toLowerCase();
  return value.startsWith('data:') || value.startsWith('blob:');
}

function mergeStyle(currentStyle: string | null, nextStyle: string): string {
  const normalizedCurrent = currentStyle?.trim().replace(/;$/, '') ?? '';
  const normalizedNext = nextStyle.trim().replace(/;$/, '');
  if (!normalizedCurrent) return `${normalizedNext};`;
  return `${normalizedCurrent}; ${normalizedNext};`;
}
