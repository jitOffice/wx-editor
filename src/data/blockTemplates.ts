import type { BlockTemplate } from '@/types';

const paragraphStyle = 'margin:0 0 10px;line-height:1.8;color:#334155;font-size:15px;';
const headingStyle = 'margin:0 0 12px;color:#1e3a8a;font-size:20px;line-height:1.4;font-weight:800;';
const cardStyle = 'margin:16px 0;border:1px solid #dbeafe;border-radius:14px;padding:16px;background:#eff6ff;';
const quoteStyle = 'margin:16px 0;border-radius:0 12px 12px 0;padding:12px 15px;';
const alertStyle = 'margin:16px 0;border:1px solid #bfdbfe;border-radius:14px;padding:14px 16px;color:#475569;background:#eff6ff;';
const stepListStyle = 'margin:18px 0;padding-left:0;list-style:none;';
const stepItemStyle = 'position:relative;margin:0 0 12px;border:1px solid #dbeafe;border-radius:12px;padding:12px 14px;background:#ffffff;';
const timelineStyle = 'margin:18px 0;border-left:2px solid #bfdbfe;padding-left:16px;';
const timelineItemStyle = 'position:relative;margin:0 0 16px;border-radius:12px;padding:12px 14px;background:#eff6ff;';
const gridStyle = 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:16px 0;';
const gridItemStyle = 'border:1px solid #dbeafe;border-radius:12px;padding:13px;background:#eff6ff;';
const linkListStyle = 'margin:16px 0;border:1px solid #dbeafe;border-radius:14px;padding:8px 14px;background:#ffffff;';
const linkStyle = 'display:block;padding:10px 0;color:#2563eb;text-decoration:none;border-bottom:1px solid #dbeafe;';

export const blockTemplates: BlockTemplate[] = [
  {
    id: 'lead-quote',
    name: '重点引言',
    category: '内容强调',
    description: '用于开头观点、核心结论或名言引用。',
    icon: 'quote',
    html: `<blockquote class="wx-quote" data-wx-block="quote" style="${quoteStyle}"><p style="${paragraphStyle}margin-bottom:0;">在这里写下文章的核心观点，让读者快速理解本文价值。</p></blockquote>`
  },
  {
    id: 'info-card',
    name: '信息卡片',
    category: '结构组件',
    description: '用于承载结论、清单、产品亮点。',
    icon: 'card',
    html: `<div class="wx-card" data-wx-block="card" style="${cardStyle}"><h2 style="${headingStyle}">核心要点</h2><p style="${paragraphStyle}margin-bottom:0;">用 2 到 3 句话总结这一段内容，帮助读者快速抓住重点。</p></div>`
  },
  {
    id: 'alert-note',
    name: '提示提醒',
    category: '内容强调',
    description: '用于风险提示、注意事项或重要补充。',
    icon: 'alert',
    html: `<div class="wx-alert" data-wx-block="alert" style="${alertStyle}"><strong style="display:block;margin-bottom:6px;color:#2563eb;font-weight:800;">温馨提示</strong><p style="${paragraphStyle}margin-bottom:0;">这里放置需要读者特别关注的信息，适合提醒、风险说明或操作建议。</p></div>`
  },
  {
    id: 'step-list',
    name: '步骤清单',
    category: '结构组件',
    description: '用于教程步骤、执行路径、操作流程。',
    icon: 'steps',
    html: `<ol class="wx-steps" data-wx-block="steps" style="${stepListStyle}"><li style="${stepItemStyle}"><strong style="display:block;margin-bottom:5px;color:#2563eb;">01 第一步</strong><p style="${paragraphStyle}margin-bottom:0;">说明本步骤要完成的关键动作。</p></li><li style="${stepItemStyle}"><strong style="display:block;margin-bottom:5px;color:#2563eb;">02 第二步</strong><p style="${paragraphStyle}margin-bottom:0;">补充注意事项和判断标准。</p></li><li style="${stepItemStyle}"><strong style="display:block;margin-bottom:5px;color:#2563eb;">03 第三步</strong><p style="${paragraphStyle}margin-bottom:0;">给出结果验收或下一步建议。</p></li></ol>`
  },
  {
    id: 'timeline',
    name: '时间线',
    category: '结构组件',
    description: '用于版本历程、项目进度、事件回顾。',
    icon: 'timeline',
    html: `<div class="wx-timeline" data-wx-block="timeline" style="${timelineStyle}"><div class="wx-timeline-item" style="${timelineItemStyle}"><strong style="display:block;margin-bottom:5px;color:#2563eb;">阶段一</strong><p style="${paragraphStyle}margin-bottom:0;">描述关键背景和目标。</p></div><div class="wx-timeline-item" style="${timelineItemStyle}"><strong style="display:block;margin-bottom:5px;color:#2563eb;">阶段二</strong><p style="${paragraphStyle}margin-bottom:0;">描述过程中的重要进展。</p></div><div class="wx-timeline-item" style="${timelineItemStyle}margin-bottom:0;"><strong style="display:block;margin-bottom:5px;color:#2563eb;">阶段三</strong><p style="${paragraphStyle}margin-bottom:0;">总结阶段成果和后续方向。</p></div></div>`
  },
  {
    id: 'two-column-grid',
    name: '双列要点',
    category: '排版组件',
    description: '用于并列展示卖点、对比项或模块摘要。',
    icon: 'grid',
    html: `<div class="wx-grid" data-wx-block="grid" style="${gridStyle}"><div class="wx-grid-item" style="${gridItemStyle}"><strong style="display:block;margin-bottom:5px;color:#2563eb;">要点一</strong><p style="${paragraphStyle}margin-bottom:0;">一句话解释这个要点的价值。</p></div><div class="wx-grid-item" style="${gridItemStyle}"><strong style="display:block;margin-bottom:5px;color:#2563eb;">要点二</strong><p style="${paragraphStyle}margin-bottom:0;">一句话解释这个要点的价值。</p></div></div>`
  },
  {
    id: 'link-list',
    name: '链接集合',
    category: '转化组件',
    description: '用于资料导航、相关阅读、产品入口。',
    icon: 'link',
    html: `<div class="wx-link-list" data-wx-block="links" style="${linkListStyle}"><a href="https://example.com" style="${linkStyle}">相关阅读：补充背景资料</a><a href="https://example.com" style="${linkStyle}">延伸工具：获取模板清单</a><a href="https://example.com" style="${linkStyle}border-bottom:0;">行动入口：了解完整方案</a></div>`
  },
  {
    id: 'media-placeholder',
    name: '配图占位',
    category: '排版组件',
    description: '用于预留封面图、流程图或产品截图位置。',
    icon: 'image',
    html: '<figure class="wx-media" data-wx-block="media" style="margin:16px 0;border-radius:14px;padding:14px;background:#eff6ff;"><div class="wx-media-placeholder" style="display:flex;align-items:center;justify-content:center;min-height:96px;border:1px dashed #93c5fd;border-radius:12px;color:#2563eb;background:#ffffff;">在这里替换为文章配图或产品截图</div><figcaption style="margin-top:8px;color:#64748b;font-size:12px;text-align:center;">图片说明：补充图片来源、场景或关键结论。</figcaption></figure>'
  },
  {
    id: 'divider',
    name: '分割线',
    category: '排版组件',
    description: '用于分隔章节，提升长文阅读节奏。',
    icon: 'divider',
    html: '<hr class="wx-divider" data-wx-block="divider" style="border:0;height:1px;margin:24px 0;line-height:1px;" />'
  },
  {
    id: 'code-block',
    name: '代码块',
    category: '技术内容',
    description: '用于教程、开发笔记、技术示例。',
    icon: 'code',
    html: '<pre class="wx-code" data-wx-block="code" style="overflow-x:auto;border-radius:12px;padding:14px;color:#e2e8f0;background:#0f172a;font-size:13px;line-height:1.7;"><code>const message = "这里放置代码示例";</code></pre>'
  },
  {
    id: 'summary-card',
    name: '总结卡片',
    category: '结构组件',
    description: '用于文末总结、观点复盘、行动建议。',
    icon: 'summary',
    html: `<div class="wx-card" data-wx-block="card" style="${cardStyle}"><h2 style="${headingStyle}">本文小结</h2><ul style="margin:0;padding-left:20px;color:#334155;line-height:1.8;"><li>核心观点一：用一句话概括。</li><li>核心观点二：说明它为什么重要。</li><li>行动建议：告诉读者下一步可以做什么。</li></ul></div>`
  },
  {
    id: 'cta-card',
    name: '结尾引导',
    category: '转化组件',
    description: '用于文末关注、留言、咨询转化。',
    icon: 'send',
    html: `<div class="wx-card" data-wx-block="card" style="${cardStyle}text-align:center;"><h2 style="${headingStyle}">下一步行动</h2><p style="${paragraphStyle}margin-bottom:0;">如果你觉得本文有帮助，可以收藏并分享给需要的人。</p></div>`
  }
];
