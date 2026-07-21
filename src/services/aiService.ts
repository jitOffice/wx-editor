import { getAIConfig } from '@/services/runtimeConfig';
import type { AIChatMessage, AICommand, AIResult, AIStyleBlockType, AITaskType } from '@/types';

export const aiCommands: AICommand[] = [
  { type: 'polish', name: '润色表达', description: '优化语气、逻辑和可读性。' },
  { type: 'continue', name: '继续写作', description: '根据上下文补充下一段内容。' },
  { type: 'titles', name: '生成标题', description: '生成多个适合公众号传播的标题。' },
  { type: 'summary', name: '生成摘要', description: '提炼文章摘要和核心价值。' },
  { type: 'outline', name: '生成大纲', description: '生成结构化文章大纲。' },
  { type: 'layout', name: '排版建议', description: '推荐适合当前内容的排版结构。' }
];

export const aiStyleOptions: Array<{ type: AIStyleBlockType; name: string; description: string }> = [
  { type: 'card', name: '信息卡片', description: '适合完整段落、观点说明、AI 建议。' },
  { type: 'quote', name: '重点引言', description: '适合核心观点、金句、开头摘要。' },
  { type: 'alert', name: '提示提醒', description: '适合注意事项、风险提示、操作提醒。' },
  { type: 'steps', name: '步骤清单', description: '适合流程、方案、执行步骤。' },
  { type: 'summary', name: '总结卡片', description: '适合文末总结、复盘和行动建议。' }
];

type DeepSeekMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

type DeepSeekResponse = {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
};

export function stripHtml(html: string): string {
  const container = document.createElement('div');
  container.innerHTML = html;
  return container.textContent?.replace(/\s+/g, ' ').trim() ?? '';
}

export async function runAICommand(type: AITaskType, html: string): Promise<AIResult> {
  const plainText = stripHtml(html);
  const clippedText = plainText.slice(0, 1200);
  let content: string;

  if (isDeepSeekConfigured()) {
    try {
      content = await requestDeepSeek([
        buildSystemMessage(),
        {
          role: 'user',
          content: `请对当前公众号文章执行「${getTaskName(type)}」任务。\n\n当前文章内容：\n${clippedText || '当前文档还没有正文。'}`
        }
      ]);
    } catch (error) {
      console.warn('DeepSeek 调用失败，已回退到本地生成。', error);
      content = await buildMockResultWithDelay(type, clippedText);
    }
  } else {
    content = await buildMockResultWithDelay(type, clippedText);
  }

  return {
    type,
    content,
    createdAt: new Date().toISOString()
  };
}

export async function generateAIChatReply(prompt: string, articleHtml: string, history: AIChatMessage[]): Promise<string> {
  const articleText = stripHtml(articleHtml).slice(0, 1600);
  const recentMessages = history
    .slice(-6)
    .filter((message) => message.content.trim())
    .map<DeepSeekMessage>((message) => ({
      role: message.role,
      content: message.content
    }));

  if (isDeepSeekConfigured()) {
    try {
      return await requestDeepSeek([
        buildSystemMessage(),
        {
          role: 'user',
          content: `当前正在编辑的公众号文章上下文：\n${articleText || '当前文档还没有正文。'}\n\n请基于上下文继续协助创作。要求：内容可直接用于公众号文章；表达自然；不要输出 HTML；如果适合清单，请用编号列表。`
        },
        ...recentMessages,
        {
          role: 'user',
          content: prompt
        }
      ]);
    } catch (error) {
      console.warn('DeepSeek 调用失败，已回退到本地生成。', error);
    }
  }

  const recentContext = history
    .slice(-4)
    .map((message) => `${message.role === 'user' ? '用户' : 'AI'}：${message.content}`)
    .join('\n');
  await new Promise((resolve) => window.setTimeout(resolve, 420));
  return buildChatResult(prompt, articleText.slice(0, 600), recentContext);
}

export function createAIStyledHtml(content: string, styleType: AIStyleBlockType): string {
  const richContent = textToRichHtml(content);
  switch (styleType) {
    case 'quote':
      return `<blockquote class="wx-quote" data-wx-block="quote" style="margin:16px 0;padding:10px 14px;">${richContent}</blockquote>`;
    case 'alert':
      return `<div class="wx-alert" data-wx-block="alert" style="margin:16px 0;border:1px solid #dbeafe;border-radius:14px;padding:14px 16px;background:#eff6ff;"><strong style="display:block;margin-bottom:6px;">AI 提醒</strong>${richContent}</div>`;
    case 'steps':
      return `<div class="wx-card" data-wx-block="card" style="margin:16px 0;border:1px solid #dbeafe;border-radius:12px;padding:16px;background:#eff6ff;"><h2 style="margin:0 0 12px;font-size:20px;line-height:1.4;">AI 步骤建议</h2>${textToStepsHtml(content)}</div>`;
    case 'summary':
      return `<div class="wx-card" data-wx-block="card" style="margin:16px 0;border:1px solid #dbeafe;border-radius:12px;padding:16px;background:#eff6ff;"><h2 style="margin:0 0 12px;font-size:20px;line-height:1.4;">AI 总结</h2>${richContent}</div>`;
    case 'card':
    default:
      return `<div class="wx-card" data-wx-block="card" style="margin:16px 0;border:1px solid #dbeafe;border-radius:12px;padding:16px;background:#eff6ff;"><h2 style="margin:0 0 12px;font-size:20px;line-height:1.4;">AI 生成内容</h2>${richContent}</div>`;
  }
}

export function createAIMessageHtml(content: string, styleType: AIStyleBlockType = 'card'): string {
  return createAIStyledHtml(content, styleType);
}

function isDeepSeekConfigured(): boolean {
  return Boolean(getAIConfig().apiKey);
}

function buildSystemMessage(): DeepSeekMessage {
  return {
    role: 'system',
    content: '你是 JitWord AI助手，专注微信公众号文章创作、润色、结构优化和排版建议。请使用中文回答，内容要清晰、可直接发布或编辑；不要编造事实；不要输出 Markdown 代码块或 HTML。'
  };
}

async function requestDeepSeek(messages: DeepSeekMessage[]): Promise<string> {
  const config = getAIConfig();
  if (!config.apiKey) throw new Error('未配置 DeepSeek API Key。');

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 30000);

  try {
    const response = await fetch(config.apiBase, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`
      },
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: 0.7,
        stream: false
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      const message = await response.text().catch(() => '');
      throw new Error(`DeepSeek 请求失败：${response.status} ${message.slice(0, 120)}`);
    }

    const payload = (await response.json()) as DeepSeekResponse;
    const content = payload.choices?.[0]?.message?.content?.trim();
    if (!content) throw new Error('DeepSeek 响应为空。');
    return content;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

async function buildMockResultWithDelay(type: AITaskType, plainText: string): Promise<string> {
  await new Promise((resolve) => window.setTimeout(resolve, 280));
  return buildMockResult(type, plainText);
}

function getTaskName(type: AITaskType): string {
  return aiCommands.find((command) => command.type === type)?.name ?? type;
}

function buildChatResult(prompt: string, articleText: string, recentContext: string): string {
  const source = articleText || '当前文档还没有足够正文，可以先生成一版初稿。';
  const contextHint = recentContext ? '我已结合最近对话和当前文章上下文。' : '我将基于当前文章上下文生成内容。';
  if (/标题|title/i.test(prompt)) {
    return ['这里给你 3 个公众号标题方向：', '1. 用 AI 重构公众号创作：从写作到排版的一站式流程', '2. 新媒体编辑如何用 AI 提升文章生产效率', '3. 公众号排版不再割裂：AI 编辑器的完整工作台'].join('\n');
  }
  if (/大纲|结构|outline/i.test(prompt)) {
    return ['建议采用以下结构：', '1. 先说明目标读者和痛点。', '2. 再用一个真实场景展开问题。', '3. 中段给出方法、步骤和工具清单。', '4. 结尾用总结卡片承接行动建议。'].join('\n');
  }
  if (/润色|优化|polish/i.test(prompt)) {
    return `${contextHint}\n\n建议把表达调整为：${source}\n\n优化重点：结论前置、减少抽象描述，并补充对读者的直接收益。`;
  }
  return `${contextHint}\n\n围绕“${prompt}”，可以这样写：\n1. 先用一句话抛出核心观点，降低读者理解成本。\n2. 接着结合当前文章内容补充背景：${source.slice(0, 120)}。\n3. 最后给出可执行建议，让读者知道下一步应该如何行动。`;
}

function textToRichHtml(text: string): string {
  const blocks: string[] = [];
  let listItems: string[] = [];
  let listType: 'ordered' | 'unordered' = 'ordered';
  let codeLines: string[] = [];
  let isCodeBlock = false;

  const flushList = (): void => {
    if (listItems.length === 0) return;
    const tag = listType === 'ordered' ? 'ol' : 'ul';
    const listStyle = listType === 'ordered' ? 'list-style:none;' : 'list-style:disc;padding-left:22px;';
    blocks.push(`<${tag} class="wx-steps" data-wx-block="steps" style="margin:18px 0;padding-left:0;${listStyle}">${listItems.map((item) => `<li style="margin-bottom:12px;border-radius:12px;padding:12px 14px;background:#f8fafc;"><p style="margin:0;">${renderInlineMarkdown(item)}</p></li>`).join('')}</${tag}>`);
    listItems = [];
  };

  const flushCodeBlock = (): void => {
    if (codeLines.length === 0) return;
    blocks.push(`<pre class="wx-code" data-wx-block="code" style="overflow-x:auto;border-radius:12px;padding:14px;color:#e2e8f0;background:#0f172a;font-size:13px;line-height:1.7;"><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
    codeLines = [];
  };

  text.replace(/\r\n/g, '\n').split('\n').forEach((line) => {
    const trimmed = line.trim();
    if (/^```/.test(trimmed)) {
      if (isCodeBlock) flushCodeBlock();
      else flushList();
      isCodeBlock = !isCodeBlock;
      return;
    }

    if (isCodeBlock) {
      codeLines.push(line);
      return;
    }

    if (!trimmed) {
      flushList();
      return;
    }

    if (isMarkdownDivider(trimmed)) {
      flushList();
      blocks.push(createDividerHtml());
      return;
    }

    const orderedMatch = trimmed.match(/^\d+[.、]\s*(.+)$/);
    if (orderedMatch) {
      if (listItems.length > 0 && listType !== 'ordered') flushList();
      listType = 'ordered';
      listItems.push(orderedMatch[1].trim());
      return;
    }

    const unorderedMatch = trimmed.match(/^[-*+]\s+(.+)$/);
    if (unorderedMatch) {
      if (listItems.length > 0 && listType !== 'unordered') flushList();
      listType = 'unordered';
      listItems.push(unorderedMatch[1].trim());
      return;
    }

    flushList();
    const markdownHeading = trimmed.match(/^#{1,3}\s+(.+)$/);
    const heading = (markdownHeading?.[1] ?? trimmed).replace(/[:：]$/, '');
    if (markdownHeading || /^(一|二|三|四|五|六|七|八|九|十)[、.]|^第[一二三四五六七八九十]+[步章节]|^\d+[、.]/.test(trimmed) || trimmed.length <= 18 && /建议|总结|标题|大纲|步骤|要点|开头|结尾/.test(trimmed)) {
      blocks.push(`<h3 style="margin:12px 0 8px;font-size:16px;line-height:1.45;">${renderInlineMarkdown(heading)}</h3>`);
      return;
    }

    blocks.push(`<p style="margin:0 0 10px;line-height:1.8;">${renderInlineMarkdown(trimmed)}</p>`);
  });

  if (isCodeBlock) flushCodeBlock();
  flushList();
  return blocks.join('') || '<p></p>';
}

function createDividerHtml(): string {
  return '<hr class="wx-divider" data-wx-block="divider" style="border:0;height:1px;margin:24px 0;line-height:1px;" />';
}

function isMarkdownDivider(text: string): boolean {
  return /^(?:-{3,}|\*{3,}|_{3,})$/.test(text.replace(/\s+/g, ''));
}

function textToStepsHtml(text: string): string {
  const items = text
    .split('\n')
    .map((line) => line.replace(/^\d+[.、]\s*/, '').replace(/^[-*+]\s+/, '').trim())
    .filter((line) => line && !/^#{1,3}\s+/.test(line) && !/^```/.test(line))
    .slice(0, 8);

  if (items.length === 0) return textToRichHtml(text);
  return `<ol class="wx-steps" data-wx-block="steps" style="margin:18px 0;padding-left:0;list-style:none;">${items.map((line) => `<li style="margin-bottom:12px;border-radius:12px;padding:12px 14px;background:#f8fafc;"><p style="margin:0;">${renderInlineMarkdown(line)}</p></li>`).join('')}</ol>`;
}

function renderInlineMarkdown(text: string): string {
  return escapeHtml(text)
    .replace(/\[([^\]]+)]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" style="color:#2563eb;text-decoration:none;border-bottom:1px solid #bfdbfe;">$1</a>')
    .replace(/`([^`]+)`/g, '<code style="border-radius:5px;padding:1px 5px;color:#be123c;background:#ffe4e6;font-size:0.92em;">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong style="font-weight:800;color:#1e293b;">$1</strong>')
    .replace(/__([^_]+)__/g, '<strong style="font-weight:800;color:#1e293b;">$1</strong>')
    .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em style="font-style:italic;">$2</em>')
    .replace(/(^|[^_])_([^_]+)_/g, '$1<em style="font-style:italic;">$2</em>');
}

function buildMockResult(type: AITaskType, plainText: string): string {
  const source = plainText || '请先在编辑区输入文章内容，AI 将基于上下文生成建议。';
  switch (type) {
    case 'polish':
      return `润色建议：\n${source}\n\n优化方向：减少口语化表达，强化结论前置，并补充对读者的直接价值。`;
    case 'continue':
      return '续写段落：\n基于上文，接下来可以进一步解释这个观点背后的原因，并结合一个具体案例说明它如何应用到公众号内容生产流程中。';
    case 'titles':
      return ['3 个标题建议：', '1. 如何用 AI 把公众号文章生产效率提升一倍', '2. 从写作到排版：公众号编辑器的下一代工作流', '3. 新媒体编辑必备：一站式 AI 文章创作工具'].join('\n');
    case 'summary':
      return '摘要：\n本文围绕公众号内容创作效率、AI 辅助写作和微信兼容排版展开，目标是帮助创作者在一个工作台内完成从初稿到发布准备的完整流程。';
    case 'outline':
      return ['推荐大纲：', '一、问题背景与目标用户', '二、核心功能与使用流程', '三、AI 如何提升内容质量', '四、公众号兼容排版方案', '五、总结与行动建议'].join('\n');
    case 'layout':
      return ['排版建议：', '1. 开头使用重点引言突出核心观点。', '2. 中段使用信息卡片承载关键结论。', '3. 每 3 到 5 个段落加入分割线或小标题。', '4. 结尾加入行动引导，提升收藏和分享。'].join('\n');
    default:
      return source;
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
