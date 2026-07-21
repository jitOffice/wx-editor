export type ImageHostingProvider = 'imgbb' | 'custom';

export interface RuntimeAIConfig {
  apiKey: string;
  apiBase: string;
  model: string;
}

export interface RuntimeImageHostingConfig {
  provider: ImageHostingProvider;
  imgbbApiKey: string;
  customEndpoint: string;
  customField: string;
}

const aiConfigStorageKey = 'wx-ai-editor:ai-config';
const imageConfigStorageKey = 'wx-ai-editor:image-hosting-config';

const defaultAIConfig: RuntimeAIConfig = {
  apiKey: import.meta.env.VITE_DEEPSEEK_API_KEY?.trim() ?? '',
  apiBase: import.meta.env.VITE_DEEPSEEK_API_BASE?.trim() || 'https://api.deepseek.com/chat/completions',
  model: import.meta.env.VITE_DEEPSEEK_MODEL?.trim() || 'deepseek-chat'
};

const defaultImageHostingConfig: RuntimeImageHostingConfig = {
  provider: import.meta.env.VITE_IMAGE_UPLOAD_ENDPOINT ? 'custom' : 'imgbb',
  imgbbApiKey: import.meta.env.VITE_IMGBB_API_KEY?.trim() ?? '',
  customEndpoint: import.meta.env.VITE_IMAGE_UPLOAD_ENDPOINT?.trim() ?? '',
  customField: import.meta.env.VITE_IMAGE_UPLOAD_FIELD?.trim() || 'file'
};

export function getAIConfig(): RuntimeAIConfig {
  return {
    ...defaultAIConfig,
    ...readConfig<Partial<RuntimeAIConfig>>(aiConfigStorageKey)
  };
}

export function saveAIConfig(config: RuntimeAIConfig): RuntimeAIConfig {
  const normalized = {
    apiKey: config.apiKey.trim(),
    apiBase: config.apiBase.trim() || defaultAIConfig.apiBase,
    model: config.model.trim() || defaultAIConfig.model
  };
  writeConfig(aiConfigStorageKey, normalized);
  return normalized;
}

export function getImageHostingConfig(): RuntimeImageHostingConfig {
  return {
    ...defaultImageHostingConfig,
    ...readConfig<Partial<RuntimeImageHostingConfig>>(imageConfigStorageKey)
  };
}

export function saveImageHostingConfig(config: RuntimeImageHostingConfig): RuntimeImageHostingConfig {
  const normalized = {
    provider: config.provider,
    imgbbApiKey: config.imgbbApiKey.trim(),
    customEndpoint: config.customEndpoint.trim(),
    customField: config.customField.trim() || 'file'
  } satisfies RuntimeImageHostingConfig;
  writeConfig(imageConfigStorageKey, normalized);
  return normalized;
}

export function hasImageHostingConfig(config = getImageHostingConfig()): boolean {
  return config.provider === 'custom' ? Boolean(config.customEndpoint) : Boolean(config.imgbbApiKey);
}

function readConfig<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}

function writeConfig<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}
