import type { ExportCheckIssue, ExportResult, ThemePreset } from '@/types';

const allowedTags = new Set([
  'A', 'B', 'BLOCKQUOTE', 'BR', 'CODE', 'DIV', 'EM', 'FIGCAPTION', 'FIGURE', 'H1', 'H2', 'H3', 'H4', 'HR', 'IMG', 'LI', 'OL', 'P', 'PRE', 'SECTION', 'SPAN', 'STRONG', 'TABLE', 'TBODY', 'TD', 'TH', 'THEAD', 'TR', 'UL'
]);

const blockedTags = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT']);

const allowedAttributes = new Set(['href', 'src', 'alt', 'title', 'style', 'class', 'colspan', 'rowspan', 'data-wx-block']);

export function exportForWechat(contentHtml: string, theme: ThemePreset): ExportResult {
  const cleaned = normalizeWechatContent(sanitizeHtml(contentHtml));
  const mediaNormalized = normalizeWechatImages(cleaned);
  const linkNormalization = normalizeExternalLinks(mediaNormalized);
  const wrapped = `<section class="wx-article">${linkNormalization.html}</section>`;
  const html = inlineThemeStyles(wrapped, `${theme.css}\n.wx-article img { max-width: 100%; height: auto; display: block; margin: 12px auto; }`);
  const issues = inspectWechatCompatibility(html);
  if (linkNormalization.optimizedCount > 0) {
    issues.unshift({ level: 'info', message: `已自动将 ${linkNormalization.optimizedCount} 个链接补全为 https 标准地址。` });
  }
  return {
    html,
    issues,
    generatedAt: new Date().toISOString()
  };
}

export function sanitizeHtml(html: string): string {
  const template = document.createElement('template');
  template.innerHTML = html;
  sanitizeNode(template.content);
  return template.innerHTML;
}

export function normalizeWechatContent(html: string): string {
  const template = document.createElement('template');
  template.innerHTML = html;
  const blockClassMap: Record<string, string> = {
    quote: 'wx-quote',
    card: 'wx-card',
    alert: 'wx-alert',
    steps: 'wx-steps',
    timeline: 'wx-timeline',
    grid: 'wx-grid',
    links: 'wx-link-list',
    media: 'wx-media',
    divider: 'wx-divider',
    code: 'wx-code'
  };

  template.content.querySelectorAll<HTMLElement>('[data-wx-block]').forEach((element) => {
    const blockType = element.dataset.wxBlock ?? '';
    const className = blockClassMap[blockType];
    if (className) element.classList.add(className);
  });

  template.content.querySelectorAll('blockquote').forEach((element) => element.classList.add('wx-quote'));
  template.content.querySelectorAll('hr').forEach((element) => {
    element.classList.add('wx-divider');
    element.setAttribute('data-wx-block', 'divider');
  });
  template.content.querySelectorAll('pre').forEach((element) => element.classList.add('wx-code'));
  stripThemeManagedInlineStyles(template.content);
  applyWechatBlockFallbackStyles(template.content);
  return template.innerHTML;
}

function applyWechatBlockFallbackStyles(root: DocumentFragment): void {
  const fallbackStyles: Array<[string, string]> = [
    ['.wx-card', 'margin: 16px 0; border: 1px solid #dbeafe; border-radius: 14px; padding: 16px; background: #eff6ff;'],
    ['.wx-quote', 'margin: 16px 0; padding: 12px 15px;'],
    ['.wx-alert', 'margin: 16px 0; border: 1px solid #dbeafe; border-radius: 14px; padding: 14px 16px; color: #475569; background: #eff6ff;'],
    ['.wx-steps', 'margin: 18px 0; padding-left: 0; list-style: none;'],
    ['.wx-steps li', 'margin: 0 0 12px; border: 1px solid #dbeafe; border-radius: 12px; padding: 12px 14px; background: #ffffff;'],
    ['.wx-code', 'overflow-x: auto; border-radius: 12px; padding: 14px; color: #e2e8f0; background: #0f172a; font-size: 13px; line-height: 1.7;'],
    ['.wx-divider', 'height: 1px; border: 0; margin: 24px 0; line-height: 1px;'],
    ['.wx-timeline', 'margin: 18px 0; border-left: 2px solid #bfdbfe; padding-left: 16px;'],
    ['.wx-timeline-item', 'position: relative; margin: 0 0 16px; border-radius: 12px; padding: 12px 14px; background: #eff6ff;'],
    ['.wx-grid', 'display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 10px; margin: 16px 0;'],
    ['.wx-grid-item', 'border: 1px solid #dbeafe; border-radius: 12px; padding: 13px; background: #eff6ff;'],
    ['.wx-link-list', 'margin: 16px 0; border: 1px solid #dbeafe; border-radius: 14px; padding: 8px 14px; background: #ffffff;'],
    ['.wx-media', 'margin: 16px 0; border-radius: 14px; padding: 14px; background: #eff6ff;']
  ];

  fallbackStyles.forEach(([selector, style]) => {
    root.querySelectorAll<HTMLElement>(selector).forEach((element) => {
      element.setAttribute('style', mergeStyle(element.getAttribute('style'), style));
    });
  });
}

function stripThemeManagedInlineStyles(root: DocumentFragment): void {
  root.querySelectorAll<HTMLElement>('.wx-quote, blockquote').forEach((element) => {
    removeStyleProperties(element, ['border-left', 'color', 'background', 'background-color']);
  });
  root.querySelectorAll<HTMLElement>('.wx-divider, hr').forEach((element) => {
    removeStyleProperties(element, ['background', 'background-color', 'border-color']);
  });
}

function removeStyleProperties(element: HTMLElement, properties: string[]): void {
  const style = element.getAttribute('style');
  if (!style) return;

  const removed = new Set(properties.map((property) => property.toLowerCase()));
  const declarations = style
    .split(';')
    .map((declaration) => declaration.trim())
    .filter((declaration) => {
      const separatorIndex = declaration.indexOf(':');
      if (separatorIndex === -1) return false;
      const property = declaration.slice(0, separatorIndex).trim().toLowerCase();
      return !removed.has(property);
    });

  if (declarations.length > 0) element.setAttribute('style', `${declarations.join('; ')};`);
  else element.removeAttribute('style');
}

export function inspectWechatCompatibility(html: string): ExportCheckIssue[] {
  const issues: ExportCheckIssue[] = [];
  const template = document.createElement('template');
  template.innerHTML = html;
  const text = template.content.textContent?.trim() ?? '';
  const images = Array.from(template.content.querySelectorAll('img'));
  const links = Array.from(template.content.querySelectorAll('a'));

  if (!text) {
    issues.push({ level: 'warning', message: '正文内容为空，请先完善文章。' });
  }

  if (text.length > 3000) {
    issues.push({ level: 'info', message: '文章较长，建议增加小标题或分割线提升阅读节奏。' });
  }

  const hasMissingImageSrc = images.some((image) => !image.getAttribute('src'));
  if (hasMissingImageSrc) {
    issues.push({ level: 'warning', message: '存在缺少地址的图片，请上传或替换图片。' });
  }

  const hasLocalImage = images.some((image) => isLocalImageSrc(image.getAttribute('src') ?? ''));
  if (hasLocalImage) {
    issues.push({ level: 'warning', message: '存在本地图片，公众号不支持 data/blob 图片。请配置图床或重新上传为 https 图片后再复制。' });
  }

  const hasNonStandardLink = links.some((link) => {
    const href = link.getAttribute('href') ?? '';
    return Boolean(href) && !isStandardOrIgnorableHref(href);
  });

  if (hasNonStandardLink) {
    issues.push({ level: 'warning', message: '存在非标准链接，已尽量自动优化；仍无法识别的相对链接建议改为完整 https 地址。' });
  }

  if (!html.includes('style=')) {
    issues.push({ level: 'warning', message: '未检测到内联样式，公众号粘贴后可能丢失格式。' });
  }

  return issues;
}

export async function copyWechatHtml(html: string): Promise<void> {
  const clipboard = navigator.clipboard as (Clipboard & {
    write?: (items: ClipboardItem[]) => Promise<void>;
  }) | undefined;

  if (clipboard?.write) {
    const blob = new Blob([html], { type: 'text/html' });
    const item = new ClipboardItem({ 'text/html': blob, 'text/plain': new Blob([html], { type: 'text/plain' }) });
    await clipboard.write([item]);
    return;
  }

  if (clipboard?.writeText) {
    await clipboard.writeText(html);
    return;
  }

  throw new Error('当前浏览器不支持剪贴板写入，请手动复制 HTML。');
}

export function inlineThemeStyles(html: string, css: string): string {
  const template = document.createElement('template');
  template.innerHTML = html;
  const rules = parseSimpleCss(css);

  for (const rule of rules) {
    if (rule.selector.includes('::')) continue;
    template.content.querySelectorAll(rule.selector).forEach((element) => {
      const currentStyle = element.getAttribute('style');
      element.setAttribute('style', mergeStyle(currentStyle, rule.style));
    });
  }

  return template.innerHTML;
}

function normalizeWechatImages(html: string): string {
  const template = document.createElement('template');
  template.innerHTML = html;

  template.content.querySelectorAll<HTMLImageElement>('img').forEach((image) => {
    image.removeAttribute('width');
    image.removeAttribute('height');
    image.setAttribute('style', mergeStyle(image.getAttribute('style'), 'max-width: 100%; height: auto; display: block; margin: 12px auto;'));
  });

  return template.innerHTML;
}

function normalizeExternalLinks(html: string): { html: string; optimizedCount: number } {
  const template = document.createElement('template');
  template.innerHTML = html;
  let optimizedCount = 0;

  template.content.querySelectorAll('a[href]').forEach((link) => {
    const href = link.getAttribute('href')?.trim() ?? '';
    const normalizedHref = normalizeHref(href);
    if (normalizedHref && normalizedHref !== href) {
      link.setAttribute('href', normalizedHref);
      optimizedCount += 1;
    }
  });

  return { html: template.innerHTML, optimizedCount };
}

function normalizeHref(href: string): string {
  if (!href || isStandardOrIgnorableHref(href)) return href;
  if (href.startsWith('//')) return `https:${href}`;
  const withoutLeadingSlash = href.replace(/^\/+/, '');
  if (/^([a-z0-9-]+\.)+[a-z]{2,}([/:?#].*)?$/i.test(withoutLeadingSlash)) {
    return `https://${withoutLeadingSlash}`;
  }
  return href;
}

function isLocalImageSrc(src: string): boolean {
  const value = src.trim().toLowerCase();
  return value.startsWith('data:') || value.startsWith('blob:');
}

function isStandardOrIgnorableHref(href: string): boolean {
  const value = href.trim().toLowerCase();
  return value.startsWith('http://') || value.startsWith('https://') || value.startsWith('#') || value.startsWith('mailto:') || value.startsWith('tel:');
}

function sanitizeNode(node: Node): void {
  Array.from(node.childNodes).forEach((child) => {
    if (child.nodeType === Node.ELEMENT_NODE) {
      const element = child as HTMLElement;
      if (blockedTags.has(element.tagName)) {
        element.remove();
        return;
      }

      if (!allowedTags.has(element.tagName)) {
        element.replaceWith(...Array.from(element.childNodes));
        return;
      }

      Array.from(element.attributes).forEach((attribute) => {
        const name = attribute.name.toLowerCase();
        const value = attribute.value.trim();
        if (name.startsWith('on') || !allowedAttributes.has(name) || isUnsafeAttributeValue(element, name, value)) {
          element.removeAttribute(attribute.name);
        }
      });
    }
    sanitizeNode(child);
  });
}

function isUnsafeAttributeValue(element: HTMLElement, name: string, value: string): boolean {
  const normalizedValue = value.toLowerCase();
  if (normalizedValue.startsWith('javascript:')) return true;
  if (name !== 'src') return false;
  if (element.tagName === 'IMG' && /^data:image\/[a-z0-9.+-]+;base64,/i.test(value)) return false;
  if (element.tagName === 'IMG' && normalizedValue.startsWith('blob:')) return false;
  return normalizedValue.startsWith('data:');
}

function parseSimpleCss(css: string): Array<{ selector: string; style: string }> {
  const rules: Array<{ selector: string; style: string }> = [];
  const matches = css.matchAll(/([^{}]+)\{([^{}]+)\}/g);
  for (const match of matches) {
    const selector = match[1].trim();
    const style = match[2].replace(/\s+/g, ' ').trim();
    if (selector && style) {
      rules.push({ selector, style });
    }
  }
  return rules;
}

function mergeStyle(currentStyle: string | null, nextStyle: string): string {
  const declarations = new Map<string, string>();
  appendStyleDeclarations(nextStyle, declarations);
  appendStyleDeclarations(currentStyle ?? '', declarations);
  const merged = Array.from(declarations.entries())
    .map(([property, value]) => `${property}: ${value}`)
    .join('; ');
  return merged ? `${merged};` : '';
}

function appendStyleDeclarations(style: string, declarations: Map<string, string>): void {
  style.split(';').forEach((declaration) => {
    const separatorIndex = declaration.indexOf(':');
    if (separatorIndex === -1) return;
    const property = declaration.slice(0, separatorIndex).trim().toLowerCase();
    const value = declaration.slice(separatorIndex + 1).trim();
    if (!property || !value) return;
    declarations.set(property, value);
  });
}
