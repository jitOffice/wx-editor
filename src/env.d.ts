/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_JITWORD_SCRIPT_URL?: string;
  readonly VITE_JITWORD_SCRIPT_URLS?: string;
  readonly VITE_JITWORD_STYLE_URLS?: string;
  readonly VITE_JITWORD_GLOBAL_NAMES?: string;
  readonly VITE_JITWORD_AUTO_LOAD?: string;
  readonly VITE_DEEPSEEK_API_KEY?: string;
  readonly VITE_DEEPSEEK_API_BASE?: string;
  readonly VITE_DEEPSEEK_MODEL?: string;
  readonly VITE_IMGBB_API_KEY?: string;
  readonly VITE_IMAGE_UPLOAD_ENDPOINT?: string;
  readonly VITE_IMAGE_UPLOAD_FIELD?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>;
  export default component;
}
