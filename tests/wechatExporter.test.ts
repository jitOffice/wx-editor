import { describe, expect, it } from 'vitest';
import { exportForWechat, inspectWechatCompatibility, normalizeWechatContent, sanitizeHtml } from '../src/services/wechatExporter';
import { themePresets } from '../src/data/themePresets';

describe('wechatExporter', () => {
  it('removes dangerous tags and attributes', () => {
    const html = sanitizeHtml('<p onclick="alert(1)">正文</p><script>alert(1)</script><a href="javascript:alert(1)">链接</a>');

    expect(html).toContain('<p>正文</p>');
    expect(html).not.toContain('onclick');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('javascript:');
  });

  it('keeps safe base64 images during sanitization', () => {
    const html = sanitizeHtml('<img src="data:image/png;base64,abc" alt="截图" /><a href="javascript:alert(1)">危险链接</a>');

    expect(html).toContain('src="data:image/png;base64,abc"');
    expect(html).toContain('alt="截图"');
    expect(html).not.toContain('javascript:');
  });

  it('inlines theme styles for wechat html', () => {
    const result = exportForWechat('<h1>标题</h1><p>正文</p><blockquote class="wx-quote"><p>引用</p></blockquote>', themePresets[0]);

    expect(result.html).toContain('style=');
    expect(result.html).toContain('wx-article');
    expect(result.html).toContain('标题');
    expect(result.issues.every((issue) => issue.level !== 'error')).toBe(true);
  });

  it('inlines theme styles for expanded content blocks', () => {
    const result = exportForWechat(
      '<section class="wx-alert"><strong>提示</strong><p>正文</p></section><figure class="wx-media"><div class="wx-media-placeholder">配图</div><figcaption>说明</figcaption></figure>',
      themePresets[0]
    );

    expect(result.html).toContain('wx-alert');
    expect(result.html).toContain('wx-media-placeholder');
    expect(result.html).toContain('<figcaption');
    expect(result.html).toContain('style=');
  });

  it('normalizes non-standard links and deduplicates warnings', () => {
    const result = exportForWechat('<p><a href="example.com/a">链接一</a><a href="www.example.org/b">链接二</a><a href="/relative/path">相对链接</a><a href="/another/path">另一个相对链接</a></p>', themePresets[0]);
    const nonStandardIssues = result.issues.filter((issue) => issue.message.includes('非标准链接'));

    expect(result.html).toContain('href="https://example.com/a"');
    expect(result.html).toContain('href="https://www.example.org/b"');
    expect(nonStandardIssues).toHaveLength(1);
  });

  it('restores wx classes from style block markers', () => {
    const html = normalizeWechatContent('<section data-wx-block="alert"><strong>提示</strong><p>正文</p></section>');

    expect(html).toContain('class="wx-alert"');
  });

  it('normalizes hr as wx divider', () => {
    const html = normalizeWechatContent('<p>上文</p><hr><p>下文</p>');

    expect(html).toContain('class="wx-divider"');
    expect(html).toContain('data-wx-block="divider"');
  });

  it('lets theme override legacy quote and divider colors', () => {
    const result = exportForWechat(
      '<blockquote class="wx-quote" style="border-left:4px solid #93c5fd;color:#475569;background:#f8fafc;"><p>引用</p></blockquote><hr class="wx-divider" style="background:#dbeafe;">',
      themePresets[1]
    );

    expect(result.html).toContain('border-left: 4px solid #34d399');
    expect(result.html).toContain('background: #a7f3d0');
    expect(result.html).not.toContain('#93c5fd');
    expect(result.html).not.toContain('#dbeafe');
  });

  it('keeps wx fallback styles idempotent', () => {
    const first = normalizeWechatContent('<section class="wx-card" style="margin: 20px 0;"><p>正文</p></section>');
    const second = normalizeWechatContent(first);

    expect(second).toBe(first);
    expect(second.match(/border: 1px solid #dbeafe/g)).toHaveLength(1);
  });

  it('keeps images responsive in exported wechat html', () => {
    const result = exportForWechat('<p>正文</p><img src="https://example.com/a.png" width="800" height="400" />', themePresets[0]);

    expect(result.html).toContain('max-width: 100%');
    expect(result.html).toContain('height: auto');
    expect(result.html).not.toContain('width="800"');
    expect(result.html).not.toContain('height="400"');
  });

  it('warns once for local images that wechat cannot display', () => {
    const result = exportForWechat('<p>正文</p><img src="data:image/png;base64,abc" /><img src="blob:http://localhost/a" />', themePresets[0]);
    const localImageIssues = result.issues.filter((issue) => issue.message.includes('公众号不支持 data/blob 图片'));

    expect(localImageIssues).toHaveLength(1);
  });

  it('reports empty content risk', () => {
    const issues = inspectWechatCompatibility('<section class="wx-article" style="color:#111"></section>');

    expect(issues.some((issue) => issue.message.includes('正文内容为空'))).toBe(true);
  });
});
