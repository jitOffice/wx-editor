import { describe, expect, it } from 'vitest';
import { createAIStyledHtml } from '../src/services/aiService';

describe('aiService', () => {
  it('wraps AI content with allowed style block classes', () => {
    const html = createAIStyledHtml('第一段\n第二段', 'alert');

    expect(html).toContain('class="wx-alert"');
    expect(html).toContain('data-wx-block="alert"');
    expect(html).toContain('AI 提醒');
    expect(html).toContain('第一段');
    expect(html).toContain('line-height:1.8');
  });

  it('renders step style as wx-steps list', () => {
    const html = createAIStyledHtml('1. 第一步\n2. 第二步', 'steps');

    expect(html).toContain('class="wx-steps"');
    expect(html).toContain('data-wx-block="steps"');
    expect(html).toContain('第一步');
    expect(html).toContain('list-style:none');
  });

  it('renders markdown headings, inline styles and unordered lists as rich html', () => {
    const html = createAIStyledHtml('# 小标题\n这是一段 **重点** 内容，包含 `代码` 和 [链接](https://example.com)。\n- 要点一\n- 要点二', 'card');

    expect(html).toContain('<h3');
    expect(html).toContain('小标题');
    expect(html).toContain('<strong');
    expect(html).toContain('重点');
    expect(html).toContain('<code');
    expect(html).toContain('<a href="https://example.com"');
    expect(html).toContain('<ul');
    expect(html).not.toContain('**重点**');
    expect(html).not.toContain('[链接](https://example.com)');
  });

  it('renders markdown divider syntax as editor divider', () => {
    const html = createAIStyledHtml('第一段\n---\n第二段', 'card');

    expect(html).toContain('class="wx-divider"');
    expect(html).toContain('data-wx-block="divider"');
    expect(html).toContain('<hr');
    expect(html).not.toContain('<p style="margin:0 0 10px;line-height:1.8;">---</p>');
  });

  it('renders fenced code blocks without leaking markdown fences', () => {
    const html = createAIStyledHtml('```ts\nconst message = "hello";\n```', 'card');

    expect(html).toContain('class="wx-code"');
    expect(html).toContain('const message');
    expect(html).not.toContain('```');
  });
});
