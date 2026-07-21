import { uploadEditorImage } from '@/services/imageHostingService';
import type { EditorAdapter } from '@/types';

type JitWordFactory = (options: Record<string, unknown>) => unknown;

type JitWordCandidate = {
  createEditor?: JitWordFactory;
  createJitWord?: JitWordFactory;
  init?: JitWordFactory;
  Editor?: new (options: Record<string, unknown>) => unknown;
  Jitword?: new (options: Record<string, unknown>) => unknown;
  default?: JitWordCandidate | JitWordFactory;
};

type JitWordInstance = {
  getHTML?: () => string;
  getHtml?: () => string;
  getContent?: () => string;
  setHTML?: (html: string) => void;
  setHtml?: (html: string) => void;
  setContent?: (html: string) => void;
  insertHTML?: (html: string) => void;
  insertContent?: (html: string) => void;
  destroy?: () => void;
  mount?: (target: HTMLElement) => void;
  commands?: {
    setContent?: (html: string) => void;
    insertContent?: (html: string) => void;
  };
};

type JitWordConfig = {
  scriptUrls: string[];
  styleUrls: string[];
  globalNames: string[];
  autoLoad: boolean;
};

function withBaseUrl(path: string): string {
  const normalizedPath = path.trim();
  if (!normalizedPath || /^(https?:)?\/\//i.test(normalizedPath) || normalizedPath.startsWith('data:') || normalizedPath.startsWith('blob:')) return normalizedPath;
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  if (normalizedPath.startsWith(normalizedBase)) return normalizedPath;
  return `${normalizedBase}${normalizedPath.replace(/^\/+/, '')}`;
}

const defaultStyleUrls = [
  withBaseUrl('vendor/jitword/arco.css'),
  withBaseUrl('vendor/jitword/px-editor.css')
].join(',');
const hiddenJitWordTabPattern = /^(审阅|公文|模板|模版)$/;
const selectionMemory = new WeakMap<HTMLElement, Range>();
const selectionMemoryHandlers = new WeakMap<HTMLElement, () => void>();
const uploadRequestMeta = new WeakMap<XMLHttpRequest, { method: string; url: string }>();
let isUploadInterceptorInstalled = false;
const defaultScriptUrls = [
  withBaseUrl('vendor/jitword/vue.global.prod.js'),
  withBaseUrl('vendor/jitword/arco-vue.min.js'),
  withBaseUrl('vendor/jitword/arco-vue-icon.min.js'),
  withBaseUrl('vendor/jitword/echarts.min.js'),
  withBaseUrl('vendor/jitword/mind-elixir.js'),
  withBaseUrl('vendor/jitword/vendor/exceljs.min.js'),
  withBaseUrl('vendor/jitword/vendor/vue-demi.iife.js'),
  withBaseUrl('vendor/jitword/px-editor.standalone.js')
].join(',');

const jitWordConfig: JitWordConfig = {
  scriptUrls: (import.meta.env.VITE_JITWORD_SCRIPT_URLS || import.meta.env.VITE_JITWORD_SCRIPT_URL || defaultScriptUrls)
    .split(',')
    .map((scriptUrl: string) => withBaseUrl(scriptUrl.trim()))
    .filter(Boolean),
  styleUrls: (import.meta.env.VITE_JITWORD_STYLE_URLS || defaultStyleUrls)
    .split(',')
    .map((styleUrl: string) => withBaseUrl(styleUrl.trim()))
    .filter(Boolean),
  globalNames: (import.meta.env.VITE_JITWORD_GLOBAL_NAMES || 'PxEditor,JitWord,Jitword,JitWordSDK,JitOffice')
    .split(',')
    .map((globalName: string) => globalName.trim())
    .filter(Boolean),
  autoLoad: import.meta.env.VITE_JITWORD_AUTO_LOAD !== 'false'
};

class FallbackEditorAdapter implements EditorAdapter {
  private target?: HTMLElement;
  private onChange?: (html: string) => void;

  async mount(target: HTMLElement, initialHtml: string, onChange: (html: string) => void): Promise<void> {
    this.target = target;
    this.onChange = onChange;
    target.contentEditable = 'true';
    target.classList.add('fallback-editor', 'wx-article');
    target.innerHTML = initialHtml;
    bindSelectionMemory(target);
    target.addEventListener('input', this.handleInput);
  }

  getHTML(): string {
    return this.target?.innerHTML ?? '';
  }

  setHTML(html: string): void {
    if (!this.target) return;
    this.target.innerHTML = html;
    this.onChange?.(html);
  }

  insertHTML(html: string): void {
    if (!this.target) return;
    insertHtmlAtSelection(this.target, html);
    this.onChange?.(this.getHTML());
  }

  destroy(): void {
    this.target?.removeEventListener('input', this.handleInput);
    if (this.target) unbindSelectionMemory(this.target);
    if (this.target) {
      this.target.contentEditable = 'false';
      this.target.classList.remove('fallback-editor', 'wx-article');
    }
    this.target = undefined;
    this.onChange = undefined;
  }

  private handleInput = (): void => {
    this.onChange?.(this.getHTML());
  };
}

class LocalJitWordAdapter implements EditorAdapter {
  private instance?: JitWordInstance;
  private fallback?: FallbackEditorAdapter;
  private target?: HTMLElement;
  private onChange?: (html: string) => void;
  private handleImagePaste = (event: ClipboardEvent): void => {
    const files = extractImageFilesFromClipboardData(event.clipboardData);
    if (files.length === 0) return;
    stopNativeImageEvent(event);
    void this.insertImageFiles(files);
  };
  private handleImageDrop = (event: DragEvent): void => {
    const files = extractImageFiles(event.dataTransfer?.files);
    if (files.length === 0) return;
    stopNativeImageEvent(event);
    void this.insertImageFiles(files);
  };
  private handleImageInputChange = (event: Event): void => {
    const input = event.target instanceof HTMLInputElement ? event.target : undefined;
    if (!input || input.type !== 'file') return;
    const files = extractImageFiles(input.files);
    if (files.length === 0) return;
    stopNativeImageEvent(event);
    void this.insertImageFiles(files);
    input.value = '';
  };

  constructor(private readonly candidate: JitWordCandidate) {}

  async mount(target: HTMLElement, initialHtml: string, onChange: (html: string) => void): Promise<void> {
    installJitWordUploadInterceptor();
    this.target = target;
    this.onChange = onChange;

    try {
      const instance = this.createInstance(target, initialHtml, onChange);
      if (!instance) throw new Error('未识别 JitWord SDK 初始化方法');
      this.instance = instance;
      instance.mount?.(target);
      if (!this.getHTML()) this.setHTML(initialHtml);
    } catch (error) {
      console.warn('JitWord 本地 SDK 初始化失败，已回退到基础编辑器。', error);
      this.fallback = new FallbackEditorAdapter();
      await this.fallback.mount(target, initialHtml, onChange);
    }

    if (this.target) {
      cleanupJitWordChrome(this.target);
      bindSelectionMemory(this.target);
      const editableHost = getEditableHost(this.target);
      if (editableHost && editableHost !== this.target) bindSelectionMemory(editableHost);
      this.bindImageInsertionCapture(this.target);
      window.setTimeout(() => cleanupJitWordChrome(this.target), 80);
      window.setTimeout(() => cleanupJitWordChrome(this.target), 300);
      window.setTimeout(() => this.fallbackIfEditorIsBlank(initialHtml, onChange), 1200);
    }
  }

  getHTML(): string {
    if (this.fallback) return this.fallback.getHTML();
    const editableHtml = this.target ? getEditableHtml(this.target) : '';
    const instance = this.instance;
    const html = instance?.getHTML?.() ?? instance?.getHtml?.() ?? instance?.getContent?.();
    if (editableHtml && (!html || isWechatStyledHtml(editableHtml))) return editableHtml;
    return typeof html === 'string' ? html : editableHtml;
  }

  setHTML(html: string): void {
    if (this.fallback) {
      this.fallback.setHTML(html);
      return;
    }

    const instance = this.instance;
    if (instance?.setHTML) instance.setHTML(html);
    else if (instance?.setHtml) instance.setHtml(html);
    else if (instance?.setContent) instance.setContent(html);
    else if (instance?.commands?.setContent) instance.commands.setContent(html);
    else if (this.target) this.target.innerHTML = html;

    this.onChange?.(this.getHTML());
  }

  insertHTML(html: string): void {
    if (this.fallback) {
      this.fallback.insertHTML(html);
      return;
    }

    const instance = this.instance;
    const editableHost = this.target ? getEditableHost(this.target) : undefined;
    if (editableHost && isWechatStyledHtml(html)) {
      bindSelectionMemory(editableHost);
      insertHtmlAtSelection(editableHost, html);
    }
    else if (instance?.insertHTML) instance.insertHTML(html);
    else if (instance?.insertContent) instance.insertContent(html);
    else if (instance?.commands?.insertContent) instance.commands.insertContent(html);
    else if (this.target && isEditableContentHost(this.target)) insertHtmlAtSelection(this.target, html);

    this.onChange?.(this.getHTML());
  }

  destroy(): void {
    if (this.target) {
      this.unbindImageInsertionCapture(this.target);
      unbindSelectionMemory(this.target);
    }
    this.fallback?.destroy();
    this.instance?.destroy?.();
    this.instance = undefined;
    this.fallback = undefined;
    this.target = undefined;
    this.onChange = undefined;
  }

  private fallbackIfEditorIsBlank(initialHtml: string, onChange: (html: string) => void): void {
    if (!this.target || this.fallback) return;

    const visibleText = normalizeText(this.target.textContent ?? '');
    const hasEditableSurface = hasVisibleEditableSurface(this.target);
    const isStuckLoading = /^Loading\.?\.?.?$/i.test(visibleText) || visibleText === '';
    const isTargetVisible = isElementVisible(this.target);

    if (!hasEditableSurface || isStuckLoading || !isTargetVisible) {
      console.warn('JitWord 编辑器未在预期时间内可见渲染，已回退到基础编辑器。');
      this.instance?.destroy?.();
      this.instance = undefined;
      this.target.innerHTML = '';
      this.target.removeAttribute('data-wx-editor-hidden');
      this.target.style.removeProperty('display');
      this.target.classList.remove('jitword-web-only', 'jitword-single-line-menu');
      this.fallback = new FallbackEditorAdapter();
      void this.fallback.mount(this.target, initialHtml, onChange);
    }
  }

  private bindImageInsertionCapture(target: HTMLElement): void {
    target.addEventListener('paste', this.handleImagePaste, true);
    target.addEventListener('drop', this.handleImageDrop, true);
    target.addEventListener('change', this.handleImageInputChange, true);
  }

  private unbindImageInsertionCapture(target: HTMLElement): void {
    target.removeEventListener('paste', this.handleImagePaste, true);
    target.removeEventListener('drop', this.handleImageDrop, true);
    target.removeEventListener('change', this.handleImageInputChange, true);
  }

  private async insertImageFiles(files: File[]): Promise<void> {
    for (const file of files) {
      const result = await uploadEditorImage(file, { allowLocalFallback: true });
      this.insertHTML(createEditorImageHtml(result.url, file.name, result.isPersistent));
    }
  }

  private createInstance(target: HTMLElement, initialHtml: string, onChange: (html: string) => void): JitWordInstance | undefined {
    const hold = ensureTargetId(target);
    const options = {
      hold,
      el: target,
      element: target,
      target,
      container: target,
      content: initialHtml,
      value: initialHtml,
      defaultValue: initialHtml,
      html: initialHtml,
      appTitle: ' ',
      logo: ' ',
      defaultView: 'web',
      viewMode: 'web',
      mode: 'web',
      showLogo: false,
      showHeader: false,
      showTitle: false,
      showCollaborate: false,
      showCollaboration: false,
      showLocale: false,
      showI18n: false,
      showFloatToolBar: false,
      showRightToolbar: false,
      showScrollNav: false,
      showPageSettings: false,
      hideFooter: true,
      hideToc: true,
      hideBubbleMenu: false,
      showViewMode: false,
      showViewSwitch: false,
      enableCollaboration: false,
      enableCollaborationCursor: false,
      enableAutoLoad: false,
      enableAutoSave: false,
      action: '/upload/free',
      uploadUrl: '/upload/free',
      uploadAction: '/upload/free',
      imageUploadUrl: '/upload/free',
      fileUploadUrl: '/upload/free',
      uploadImage: uploadJitWordImageUrl,
      uploadImg: uploadJitWordImageUrl,
      imageUpload: uploadJitWordImageUrl,
      customUploadImage: uploadJitWordImageObject,
      uploadFile: uploadJitWordImageUrl,
      readMode: false,
      editable: true,
      enableI18n: false,
      onChange: (payload: unknown) => onChange(this.extractHtml(payload, target)),
      onUpdate: (payload: unknown) => onChange(this.extractHtml(payload, target))
    };

    if (this.candidate.Jitword) return new this.candidate.Jitword(options) as JitWordInstance;
    if (this.candidate.Editor) return new this.candidate.Editor(options) as JitWordInstance;

    const factory = this.resolveFactory(this.candidate);
    const instance = factory?.(options);
    return this.normalizeInstance(instance);
  }

  private resolveFactory(candidate: JitWordCandidate): JitWordFactory | undefined {
    if (candidate.createEditor) return candidate.createEditor;
    if (candidate.createJitWord) return candidate.createJitWord;
    if (candidate.init) return candidate.init;
    if (typeof candidate.default === 'function') return candidate.default;
    if (candidate.default && typeof candidate.default === 'object') return this.resolveFactory(candidate.default);
    return undefined;
  }

  private normalizeInstance(instance: unknown): JitWordInstance | undefined {
    return instance && typeof instance === 'object' ? (instance as JitWordInstance) : undefined;
  }

  private extractHtml(payload: unknown, target: HTMLElement): string {
    if (typeof payload === 'string') return payload;
    if (payload && typeof payload === 'object') {
      const record = payload as Record<string, unknown>;
      if (typeof record.html === 'string') return record.html;
      if (typeof record.content === 'string') return record.content;
      const editor = record.editor as JitWordInstance | undefined;
      const editorHtml = editor?.getHTML?.() ?? editor?.getHtml?.() ?? editor?.getContent?.();
      if (typeof editorHtml === 'string') return editorHtml;
    }
    return target.innerHTML;
  }
}

export async function createJitWordAdapter(): Promise<EditorAdapter> {
  const candidate = await loadLocalJitWordCandidate();
  return candidate ? new LocalJitWordAdapter(candidate) : new FallbackEditorAdapter();
}

async function loadLocalJitWordCandidate(): Promise<JitWordCandidate | undefined> {
  const existingCandidate = readCandidateFromWindow();
  if (existingCandidate || !jitWordConfig.autoLoad) return existingCandidate;

  await Promise.all(jitWordConfig.styleUrls.map(loadStyle));

  ensureBrowserProcessShim();

  try {
    for (const scriptUrl of jitWordConfig.scriptUrls) {
      await loadScript(scriptUrl);
    }
  } catch (error) {
    console.info(`未加载到本地 JitWord SDK：${jitWordConfig.scriptUrls.join(', ')}，当前使用基础编辑器。`, error);
    return undefined;
  }

  return readCandidateFromWindow();
}

function ensureBrowserProcessShim(): void {
  const windowRecord = window as unknown as Window & Record<string, unknown>;
  if (!windowRecord.process) {
    windowRecord.process = { env: {} };
  }
}

function readCandidateFromWindow(): JitWordCandidate | undefined {
  const windowRecord = window as unknown as Window & Record<string, unknown>;
  for (const globalName of jitWordConfig.globalNames) {
    const candidate = normalizeCandidate(windowRecord[globalName]);
    if (candidate) return candidate;
  }
  return undefined;
}

function normalizeCandidate(candidate: unknown): JitWordCandidate | undefined {
  if (typeof candidate === 'function') {
    return { createEditor: candidate as JitWordFactory };
  }
  if (candidate && typeof candidate === 'object') {
    return candidate as JitWordCandidate;
  }
  return undefined;
}

function cleanupJitWordChrome(target?: HTMLElement): void {
  if (!target) return;

  target.classList.add('jitword-web-only');
  const chromeTextPattern = /协同|国际化|多语言|中文|English|Logo|Back\s*home|返回首页|首页|版本管理|AI\s*配置|AI\s*设置|工具栏|浮动工具|JitWord\s*协同|Word\s*视图|Web\s*视图|web\s*视图|word\s*视图/i;
  const candidates = Array.from(target.querySelectorAll<HTMLElement>('button, a, span, div, section, header, footer, nav, [class], [title], [aria-label]'));

  candidates.forEach((element) => {
    if (isProtectedEditorElement(element, target)) return;

    const text = normalizeText(element.textContent ?? '');
    const meta = `${element.className} ${element.id} ${element.getAttribute('title') ?? ''} ${element.getAttribute('aria-label') ?? ''}`;
    const shouldHide = chromeTextPattern.test(text) || chromeTextPattern.test(meta);
    if (!shouldHide) return;

    const removable = findChromeContainer(element, target);
    if (removable && !isProtectedEditorElement(removable, target)) {
      removable.dataset.wxEditorHidden = 'true';
      removable.style.display = 'none';
    }
  });

  hideUnwantedJitWordTabs(target);
  enhanceSingleLineStartMenu(target);
  bindMenuEnhancerRefresh(target);
}

function hideUnwantedJitWordTabs(target: HTMLElement): void {
  const candidates = Array.from(target.querySelectorAll<HTMLElement>('button, [role="tab"], [role="menuitem"], a, span, div'));

  candidates.forEach((element) => {
    const text = normalizeText(element.textContent ?? '');
    if (!hiddenJitWordTabPattern.test(text)) return;

    const removable = findJitWordTabContainer(element, target);
    if (!removable || isProtectedEditorElement(removable, target)) return;

    removable.dataset.wxEditorHidden = 'true';
    removable.style.display = 'none';
  });
}

function findJitWordTabContainer(element: HTMLElement, boundary: HTMLElement): HTMLElement | undefined {
  let current: HTMLElement | null = element;
  while (current && current.parentElement && current.parentElement !== boundary) {
    const role = current.getAttribute('role') ?? '';
    const meta = `${current.className} ${role}`;
    const text = normalizeText(current.textContent ?? '');
    const rect = current.getBoundingClientRect();
    const isTabLike = /tab|menu|nav|toolbar|ribbon/i.test(meta) || current.tagName === 'BUTTON' || current.tagName === 'A';
    if (isTabLike && hiddenJitWordTabPattern.test(text) && rect.height <= 80) return current;
    current = current.parentElement;
  }
  return element;
}

function normalizeText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function enhanceSingleLineStartMenu(target: HTMLElement): void {
  hideUnwantedJitWordTabs(target);
  restoreLegacyMenuShells(target);
  const menus = findStartMenuElements(target);
  if (menus.length === 0) return;

  cleanupStaleMenuEnhancements(target, menus);
  target.classList.add('jitword-single-line-menu');
  menus.forEach((menu) => enhanceMenuRow(menu));
}

function restoreLegacyMenuShells(target: HTMLElement): void {
  target.querySelectorAll<HTMLElement>('.jitword-menu-scroll-shell').forEach((shell) => {
    const menu = shell.querySelector<HTMLElement>('.jitword-start-menu-row');
    if (menu && shell.parentElement) {
      shell.parentElement.insertBefore(menu, shell);
    }
    shell.remove();
  });
}

function cleanupStaleMenuEnhancements(target: HTMLElement, activeMenus: HTMLElement[]): void {
  target.querySelectorAll<HTMLElement>('.jitword-menu-scroll-control').forEach((control) => {
    const ownerRow = control.closest<HTMLElement>('.jitword-start-menu-row');
    if (!ownerRow || !activeMenus.includes(ownerRow)) control.remove();
  });

  target.querySelectorAll<HTMLElement>('.jitword-start-menu-row').forEach((row) => {
    if (activeMenus.includes(row)) return;
    row.classList.remove('jitword-start-menu-row');
    delete row.dataset.wxMenuEnhanced;
  });
}

function enhanceMenuRow(menu: HTMLElement): void {
  cleanupMenuRowControls(menu);

  menu.dataset.wxMenuEnhanced = 'true';
  menu.dataset.wxMenuId ??= crypto.randomUUID();
  menu.classList.add('jitword-start-menu-row');

  const leftButton = createMenuScrollButton('left');
  const rightButton = createMenuScrollButton('right');
  leftButton.dataset.wxMenuControlFor = menu.dataset.wxMenuId;
  rightButton.dataset.wxMenuControlFor = menu.dataset.wxMenuId;
  bindMenuScrollControl(leftButton, menu, -1);
  bindMenuScrollControl(rightButton, menu, 1);

  const controlsHost = menu.parentElement ?? menu;
  if (window.getComputedStyle(controlsHost).position === 'static') {
    controlsHost.style.position = 'relative';
  }

  const top = menu.offsetTop + menu.offsetHeight / 2;
  leftButton.style.top = `${top}px`;
  rightButton.style.top = `${top}px`;
  controlsHost.append(leftButton, rightButton);
}

function bindMenuScrollControl(button: HTMLButtonElement, menu: HTMLElement, direction: -1 | 1): void {
  const scroll = (event: Event): void => {
    event.preventDefault();
    event.stopPropagation();
    if ('stopImmediatePropagation' in event) event.stopImmediatePropagation();

    const distance = Math.max(180, Math.floor(menu.clientWidth * 0.6));
    menu.scrollLeft += direction * distance;
  };

  button.addEventListener('pointerdown', scroll, true);
  button.addEventListener('click', scroll, true);
}

function cleanupMenuRowControls(menu: HTMLElement): void {
  menu.querySelectorAll<HTMLElement>(':scope > .jitword-menu-scroll-control').forEach((control) => control.remove());
  if (!menu.dataset.wxMenuId || !menu.parentElement) return;
  menu.parentElement.querySelectorAll<HTMLElement>(`.jitword-menu-scroll-control[data-wx-menu-control-for="${menu.dataset.wxMenuId}"]`).forEach((control) => control.remove());
}

function findStartMenuElements(target: HTMLElement): HTMLElement[] {
  const candidates = Array.from(target.querySelectorAll<HTMLElement>('[role="menubar"], nav, header, [class*="menu"], [class*="Menu"], [class*="toolbar"], [class*="Toolbar"], [class*="ribbon"], [class*="Ribbon"], [class*="tabs-nav"], .px-editor-toolbar-content, .px-editor-toolbar-menu'));
  const targetTop = target.getBoundingClientRect().top;
  const scoredCandidates = candidates
    .map((element) => ({ element, score: getMenuCandidateScore(element, targetTop, target) }))
    .filter((candidate) => candidate.score > 0)
    .sort((first, second) => second.score - first.score);

  const selected: HTMLElement[] = [];
  const leafCandidates = scoredCandidates.filter(({ element }) => {
    return !scoredCandidates.some(({ element: otherElement }) => element !== otherElement && element.contains(otherElement));
  });

  leafCandidates.forEach(({ element }) => {
    const overlapsSelected = selected.some((selectedElement) => selectedElement.contains(element) || element.contains(selectedElement));
    if (!overlapsSelected) selected.push(element);
  });

  return selected.sort((first, second) => first.getBoundingClientRect().top - second.getBoundingClientRect().top).slice(0, 4);
}

function getMenuCandidateScore(element: HTMLElement, targetTop: number, target: HTMLElement): number {
  if (isProtectedEditorElement(element, target)) return 0;
  if (element.classList.contains('mobile-toolbar')) return 0;
  if (!element.classList.contains('jitword-start-menu-row') && element.querySelector('.jitword-start-menu-row')) return 0;
  if (element.querySelector('[contenteditable="true"], .ProseMirror, [role="textbox"], textarea')) return 0;

  const rect = element.getBoundingClientRect();
  const text = normalizeText(element.textContent ?? '');
  const interactiveCount = element.querySelectorAll('button, [role="button"], a').length;
  const meta = `${element.className} ${element.getAttribute('role') ?? ''}`;
  const isMenuText = /开始|插入|布局|引用|审阅|视图|文件|编辑|格式/.test(text);
  const isSemanticMenu = /menubar|toolbar|ribbon|menu|tabs-nav/i.test(meta);
  const hasEnoughControls = interactiveCount >= 2;
  const looksLikeIconToolbar = isSemanticMenu && interactiveCount >= 4;
  const isHiddenSemanticToolbar = looksLikeIconToolbar && (rect.height === 0 || rect.width === 0);
  const isReasonableSize = isHiddenSemanticToolbar || (rect.height >= 24 && rect.height <= 140 && rect.width > 240);
  const isNearTop = isHiddenSemanticToolbar || rect.top - targetTop < 220;

  if ((!isMenuText && !looksLikeIconToolbar) || !isReasonableSize || !isNearTop || !hasEnoughControls) return 0;

  const semanticScore = isSemanticMenu ? 30 : 0;
  const compactScore = isHiddenSemanticToolbar ? 70 : Math.max(0, 90 - rect.height);
  const controlScore = Math.min(interactiveCount, 16);
  const textScore = isMenuText ? 12 : 0;
  const leafToolbarScore = element.classList.contains('px-editor-toolbar-content') || element.classList.contains('px-editor-toolbar-menu') ? 40 : 0;
  return semanticScore + compactScore + controlScore + textScore + leafToolbarScore;
}

function bindMenuEnhancerRefresh(target: HTMLElement): void {
  if (target.dataset.wxMenuEnhancerBound === 'true') return;

  target.dataset.wxMenuEnhancerBound = 'true';
  target.addEventListener(
    'click',
    () => {
      window.setTimeout(() => enhanceSingleLineStartMenu(target), 80);
    },
    true
  );
}

function createMenuScrollButton(direction: 'left' | 'right'): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `jitword-menu-scroll-control ${direction}`;
  button.innerHTML = direction === 'left'
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 19.5 8 12l7.5-7.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8.5 4.5 7.5 7.5-7.5 7.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  button.setAttribute('aria-label', direction === 'left' ? '向左查看更多菜单' : '向右查看更多菜单');
  return button;
}

async function uploadJitWordImageUrl(input: unknown): Promise<string> {
  const file = extractFirstImageFile(input);
  const result = await uploadEditorImage(file, { allowLocalFallback: true });
  return result.url;
}

function installJitWordUploadInterceptor(): void {
  if (isUploadInterceptorInstalled) return;
  isUploadInterceptorInstalled = true;
  installFetchUploadInterceptor();
  installXhrUploadInterceptor();
}

function installFetchUploadInterceptor(): void {
  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const requestUrl = getRequestUrl(input);
    if (!isJitWordUploadRequest(requestUrl)) return originalFetch(input, init);

    const file = extractImageFileFromBody(init?.body);
    if (!file) return originalFetch(input, init);

    const result = await uploadEditorImage(file, { allowLocalFallback: true });
    return createUploadResponse(result.url);
  };
}

function installXhrUploadInterceptor(): void {
  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function open(method: string, url: string | URL, async?: boolean, username?: string | null, password?: string | null): void {
    uploadRequestMeta.set(this, { method, url: String(url) });
    originalOpen.call(this, method, url, async ?? true, username ?? undefined, password ?? undefined);
  };

  XMLHttpRequest.prototype.send = function send(body?: Document | XMLHttpRequestBodyInit | null): void {
    const meta = uploadRequestMeta.get(this);
    if (!meta || !isJitWordUploadRequest(meta.url)) {
      originalSend.call(this, body);
      return;
    }

    const file = extractImageFileFromBody(body);
    if (!file) {
      originalSend.call(this, body);
      return;
    }

    void uploadEditorImage(file, { allowLocalFallback: true })
      .then((result) => resolveInterceptedXhr(this, result.url))
      .catch((error) => rejectInterceptedXhr(this, error));
  };
}

function getRequestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

function isJitWordUploadRequest(url: string): boolean {
  try {
    const parsedUrl = new URL(url, window.location.origin);
    return parsedUrl.pathname === '/upload/free';
  } catch {
    return url.includes('/upload/free');
  }
}

function extractImageFileFromBody(body: BodyInit | Document | XMLHttpRequestBodyInit | null | undefined): File | undefined {
  if (!(body instanceof FormData)) return undefined;
  for (const value of body.values()) {
    if (value instanceof File && value.type.startsWith('image/')) return value;
  }
  return undefined;
}

function createUploadPayload(url: string): Record<string, unknown> {
  return {
    code: 0,
    status: 200,
    success: true,
    url,
    src: url,
    data: { url, src: url }
  };
}

function createUploadResponse(url: string): Response {
  return new Response(JSON.stringify(createUploadPayload(url)), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
}

function resolveInterceptedXhr(xhr: XMLHttpRequest, url: string): void {
  const responseText = JSON.stringify(createUploadPayload(url));
  setXhrValue(xhr, 'status', 200);
  setXhrValue(xhr, 'statusText', 'OK');
  setXhrValue(xhr, 'readyState', XMLHttpRequest.DONE);
  setXhrValue(xhr, 'responseText', responseText);
  setXhrValue(xhr, 'response', xhr.responseType === 'json' ? createUploadPayload(url) : responseText);
  dispatchXhrEvents(xhr, ['readystatechange', 'load', 'loadend']);
}

function rejectInterceptedXhr(xhr: XMLHttpRequest, error: unknown): void {
  console.warn('JitWord 图片上传拦截失败。', error);
  setXhrValue(xhr, 'status', 500);
  setXhrValue(xhr, 'statusText', 'Upload Error');
  setXhrValue(xhr, 'readyState', XMLHttpRequest.DONE);
  dispatchXhrEvents(xhr, ['readystatechange', 'error', 'loadend']);
}

function setXhrValue(xhr: XMLHttpRequest, property: keyof XMLHttpRequest, value: unknown): void {
  Object.defineProperty(xhr, property, { configurable: true, value });
}

function dispatchXhrEvents(xhr: XMLHttpRequest, eventTypes: string[]): void {
  eventTypes.forEach((eventType) => xhr.dispatchEvent(new Event(eventType)));
}

async function uploadJitWordImageObject(input: unknown): Promise<{ url: string; src: string; data: { url: string } }> {
  const url = await uploadJitWordImageUrl(input);
  return { url, src: url, data: { url } };
}

function extractFirstImageFile(input: unknown): File {
  const files = extractImageFilesFromUnknown(input);
  const file = files[0];
  if (!file) throw new Error('未获取到图片文件。');
  return file;
}

function extractImageFilesFromUnknown(input: unknown): File[] {
  if (input instanceof File) return extractImageFiles([input]);
  if (input instanceof FileList) return extractImageFiles(input);
  if (Array.isArray(input)) return extractImageFiles(input.filter((item): item is File => item instanceof File));
  if (!input || typeof input !== 'object') return [];

  const record = input as Record<string, unknown>;
  return extractImageFilesFromUnknown(record.file)
    .concat(extractImageFilesFromUnknown(record.raw))
    .concat(extractImageFilesFromUnknown(record.files))
    .concat(extractImageFilesFromUnknown((record.target as Record<string, unknown> | undefined)?.files))
    .concat(extractImageFilesFromUnknown((record.dataTransfer as Record<string, unknown> | undefined)?.files));
}

function extractImageFiles(files?: FileList | File[] | null): File[] {
  return Array.from(files ?? []).filter((file) => file.type.startsWith('image/'));
}

function extractImageFilesFromClipboardData(clipboardData?: DataTransfer | null): File[] {
  const files = extractImageFiles(clipboardData?.files);
  if (files.length > 0) return files;

  return Array.from(clipboardData?.items ?? [])
    .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
    .map((item) => item.getAsFile())
    .filter((file): file is File => Boolean(file));
}

function createEditorImageHtml(src: string, alt: string, isPersistent: boolean): string {
  const persistentHint = isPersistent ? '' : '<figcaption>本地图片已保存到草稿，如需发布到公众号建议替换为线上图片链接。</figcaption>';
  return `<figure class="wx-media" data-wx-block="media"><img src="${escapeAttribute(src)}" alt="${escapeAttribute(alt || '文章配图')}" style="max-width:100%;height:auto;display:block;margin:0 auto;" />${persistentHint}</figure>`;
}

function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function stopNativeImageEvent(event: Event): void {
  event.preventDefault();
  event.stopPropagation();
  if ('stopImmediatePropagation' in event) event.stopImmediatePropagation();
}

function isWechatStyledHtml(html: string): boolean {
  return /data-wx-block=|class=["'][^"']*wx-|style=["'][^"']*(border|background|padding|line-height|font-size)/i.test(html);
}

function getEditableHost(target: HTMLElement): HTMLElement | undefined {
  if (isEditableContentHost(target)) return target;
  const candidates = Array.from(target.querySelectorAll<HTMLElement>('[contenteditable="true"], .ProseMirror, [role="textbox"]'))
    .filter((element) => isEditableContentHost(element) && isElementVisible(element));
  return candidates.sort((first, second) => getEditableHostScore(second) - getEditableHostScore(first))[0];
}

function isEditableContentHost(element: HTMLElement | undefined): boolean {
  if (!element) return false;
  if (element.classList.contains('fallback-editor')) return true;
  if (!element.matches('[contenteditable="true"], .ProseMirror, [role="textbox"]')) return false;
  return !/toolbar|menu|ribbon|header|footer|tabs|button/i.test(`${element.className} ${element.getAttribute('role') ?? ''}`);
}

function getEditableHostScore(element: HTMLElement): number {
  const rect = element.getBoundingClientRect();
  const textLength = normalizeText(element.textContent ?? '').length;
  const area = Math.floor(rect.width * rect.height / 1000);
  return area + textLength;
}

function getEditableHtml(target: HTMLElement): string {
  const editableHost = getEditableHost(target);
  return editableHost?.innerHTML ?? '';
}

function bindSelectionMemory(target: HTMLElement): void {
  if (selectionMemoryHandlers.has(target)) return;

  const saveSelection = (): void => {
    const selection = window.getSelection();
    const range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : undefined;
    if (!range || !target.contains(range.commonAncestorContainer)) return;
    selectionMemory.set(target, range.cloneRange());
  };

  selectionMemoryHandlers.set(target, saveSelection);
  document.addEventListener('selectionchange', saveSelection);
  target.addEventListener('keyup', saveSelection, true);
  target.addEventListener('mouseup', saveSelection, true);
  target.addEventListener('pointerup', saveSelection, true);
  target.addEventListener('focusin', saveSelection, true);
}

function unbindSelectionMemory(target: HTMLElement): void {
  const saveSelection = selectionMemoryHandlers.get(target);
  if (!saveSelection) return;
  document.removeEventListener('selectionchange', saveSelection);
  target.removeEventListener('keyup', saveSelection, true);
  target.removeEventListener('mouseup', saveSelection, true);
  target.removeEventListener('pointerup', saveSelection, true);
  target.removeEventListener('focusin', saveSelection, true);
  selectionMemoryHandlers.delete(target);
  selectionMemory.delete(target);
}

function getInsertRange(target: HTMLElement): Range | undefined {
  const selection = window.getSelection();
  const liveRange = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : undefined;
  if (liveRange && target.contains(liveRange.commonAncestorContainer)) return liveRange;

  const cachedRange = selectionMemory.get(target);
  if (cachedRange && target.contains(cachedRange.commonAncestorContainer)) return cachedRange.cloneRange();
  return undefined;
}

function insertHtmlAtSelection(target: HTMLElement, html: string): void {
  const selection = window.getSelection();
  const range = getInsertRange(target);

  if (!range) {
    insertHtmlAtEnd(target, html, selection);
    return;
  }

  target.focus();
  const insertionRange = normalizeInsertRange(target, range);
  insertionRange.deleteContents();
  const template = document.createElement('template');
  template.innerHTML = html;
  const fragment = template.content.cloneNode(true);
  const lastNode = fragment.lastChild;
  insertionRange.insertNode(fragment);

  const nextRange = document.createRange();
  if (lastNode) nextRange.setStartAfter(lastNode);
  else nextRange.selectNodeContents(target);
  nextRange.collapse(true);
  selection?.removeAllRanges();
  selection?.addRange(nextRange);
  selectionMemory.set(target, nextRange.cloneRange());
}

function insertHtmlAtEnd(target: HTMLElement, html: string, selection: Selection | null): void {
  target.focus();
  trimTrailingEmptyBlocks(target);
  target.insertAdjacentHTML('beforeend', html);
  const tailRange = document.createRange();
  tailRange.selectNodeContents(target);
  tailRange.collapse(false);
  selection?.removeAllRanges();
  selection?.addRange(tailRange);
  selectionMemory.set(target, tailRange.cloneRange());
}

function normalizeInsertRange(target: HTMLElement, range: Range): Range {
  const emptyBlock = getReplaceableEmptyBlock(target, range);
  if (!emptyBlock) return range;

  const replacementRange = document.createRange();
  replacementRange.selectNode(emptyBlock);
  return replacementRange;
}

function getReplaceableEmptyBlock(target: HTMLElement, range: Range): HTMLElement | undefined {
  if (!range.collapsed) return undefined;
  let element = range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
    ? range.commonAncestorContainer as HTMLElement
    : range.commonAncestorContainer.parentElement;

  while (element && element !== target) {
    if (target.contains(element) && isDisposableEmptyBlock(element)) return element;
    element = element.parentElement;
  }
  return undefined;
}

function trimTrailingEmptyBlocks(target: HTMLElement): void {
  let lastElement = target.lastElementChild;
  let removedCount = 0;
  while (lastElement instanceof HTMLElement && isDisposableEmptyBlock(lastElement) && removedCount < 20) {
    const previousElement = lastElement.previousElementSibling;
    lastElement.remove();
    lastElement = previousElement;
    removedCount += 1;
  }
}

function isDisposableEmptyBlock(element: HTMLElement): boolean {
  if (element.dataset.wxBlock || Array.from(element.classList).some((className) => className.startsWith('wx-'))) return false;
  if (!element.matches('p, div, section, article, li, h1, h2, h3, h4')) return false;
  if (normalizeText(element.textContent ?? '')) return false;
  return Array.from(element.children).every((child) => child.tagName === 'BR');
}

function findChromeContainer(element: HTMLElement, boundary: HTMLElement): HTMLElement | undefined {
  let current: HTMLElement | null = element;
  while (current && current.parentElement && current.parentElement !== boundary) {
    if (isProtectedEditorElement(current, boundary)) return undefined;

    const textLength = normalizeText(current.textContent ?? '').length;
    const rect = current.getBoundingClientRect();
    const isSmallControl = rect.height > 0 && rect.height <= 72 && rect.width <= Math.max(420, boundary.clientWidth) && textLength <= 80;
    if (isSmallControl) return current;
    current = current.parentElement;
  }
  return undefined;
}

function isProtectedEditorElement(element: HTMLElement, boundary: HTMLElement): boolean {
  if (element === boundary) return true;
  if (element.classList.contains('editor-canvas')) return true;
  if (element.classList.contains('fallback-editor')) return true;
  if (element.matches('[contenteditable="true"], .ProseMirror, [role="textbox"], textarea')) return true;
  if (element.querySelector('[contenteditable="true"], .ProseMirror, [role="textbox"], textarea')) return true;

  const meta = `${element.className} ${element.id}`;
  return /editor|content|document|page|canvas|prosemirror/i.test(meta) && !/toolbar|menu|ribbon|header|footer|logo|locale|language|view/i.test(meta);
}

function hasVisibleEditableSurface(target: HTMLElement): boolean {
  const editableSurfaces = Array.from(target.querySelectorAll<HTMLElement>('[contenteditable="true"], .ProseMirror, [role="textbox"], textarea'));
  return editableSurfaces.some(isElementVisible);
}

function isElementVisible(element: HTMLElement): boolean {
  const rect = element.getBoundingClientRect();
  const style = window.getComputedStyle(element);
  return rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
}

function ensureTargetId(target: HTMLElement): string {
  if (target.id) return target.id;
  target.id = `jitword-editor-${crypto.randomUUID()}`;
  return target.id;
}

function loadScript(scriptUrl: string): Promise<void> {
  const existingScript = document.querySelector<HTMLScriptElement>(`script[data-jitword-sdk="${scriptUrl}"]`);
  if (existingScript?.dataset.loaded === 'true') return Promise.resolve();

  return new Promise((resolve, reject) => {
    const script = existingScript ?? document.createElement('script');
    script.dataset.jitwordSdk = scriptUrl;
    script.async = true;
    script.src = scriptUrl;
    script.onload = () => {
      script.dataset.loaded = 'true';
      resolve();
    };
    script.onerror = () => reject(new Error(`JitWord SDK 脚本加载失败：${scriptUrl}`));
    if (!existingScript) document.head.appendChild(script);
  });
}

function loadStyle(styleUrl: string): Promise<void> {
  const existingStyle = document.querySelector<HTMLLinkElement>(`link[data-jitword-style="${styleUrl}"]`);
  if (existingStyle) return Promise.resolve();

  return new Promise((resolve) => {
    const link = document.createElement('link');
    link.dataset.jitwordStyle = styleUrl;
    link.rel = 'stylesheet';
    link.href = styleUrl;
    link.onload = () => resolve();
    link.onerror = () => resolve();
    document.head.appendChild(link);
  });
}
