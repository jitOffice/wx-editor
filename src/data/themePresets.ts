import type { ThemePreset } from '@/types';

function createThemeCss(options: {
  text: string;
  background: string;
  muted: string;
  primary: string;
  primarySoft: string;
  primaryBorder: string;
  accent: string;
  codeBackground: string;
  codeText: string;
  title: string;
}): string {
  return `
    .wx-article { color: ${options.text}; background: ${options.background}; font-size: 16px; line-height: 1.88; }
    .wx-article h1 { color: ${options.title}; font-size: 25px; line-height: 1.35; margin: 0 0 20px; font-weight: 800; }
    .wx-article h2 { border-left: 4px solid ${options.primary}; padding-left: 12px; color: ${options.primary}; font-size: 20px; margin: 30px 0 14px; }
    .wx-article h3 { color: ${options.title}; font-size: 17px; margin: 22px 0 10px; }
    .wx-article p { margin: 12px 0; }
    .wx-article a { color: ${options.primary}; text-decoration: none; border-bottom: 1px solid ${options.primaryBorder}; }
    .wx-article ul, .wx-article ol { padding-left: 22px; margin: 12px 0; }
    .wx-card { margin: 16px 0; border: 1px solid ${options.primaryBorder}; border-radius: 14px; padding: 16px; background: ${options.primarySoft}; }
    .wx-card h2, .wx-card h3 { margin-top: 0; }
    .wx-article blockquote, .wx-quote { margin: 16px 0; border-left: 4px solid ${options.accent}; padding: 12px 15px; color: ${options.muted}; background: ${options.primarySoft}; }
    .wx-article hr, .wx-divider { height: 1px; border: 0; background: ${options.primaryBorder}; margin: 24px 0; line-height: 1px; }
    .wx-code { overflow-x: auto; border-radius: 12px; padding: 14px; color: ${options.codeText}; background: ${options.codeBackground}; font-size: 13px; line-height: 1.7; }
    .wx-alert { margin: 16px 0; border: 1px solid ${options.primaryBorder}; border-radius: 14px; padding: 14px 16px; color: ${options.muted}; background: ${options.primarySoft}; }
    .wx-alert strong { display: block; margin-bottom: 6px; color: ${options.primary}; }
    .wx-steps { margin: 18px 0; padding-left: 0; counter-reset: wx-step; list-style: none; }
    .wx-steps li { position: relative; margin: 0 0 12px; padding: 12px 14px 12px 46px; border: 1px solid ${options.primaryBorder}; border-radius: 12px; background: ${options.background}; }
    .wx-steps li::before { counter-increment: wx-step; content: counter(wx-step); position: absolute; left: 14px; top: 12px; width: 22px; height: 22px; border-radius: 50%; color: #fff; background: ${options.primary}; text-align: center; line-height: 22px; font-size: 12px; font-weight: 700; }
    .wx-timeline { margin: 18px 0; border-left: 2px solid ${options.primaryBorder}; padding-left: 16px; }
    .wx-timeline-item { position: relative; margin: 0 0 16px; padding: 10px 12px; border-radius: 12px; background: ${options.primarySoft}; }
    .wx-timeline-item::before { content: ''; position: absolute; left: -22px; top: 16px; width: 10px; height: 10px; border-radius: 50%; background: ${options.primary}; }
    .wx-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin: 16px 0; }
    .wx-grid-item { border: 1px solid ${options.primaryBorder}; border-radius: 12px; padding: 13px; background: ${options.primarySoft}; }
    .wx-grid-item strong { display: block; color: ${options.primary}; margin-bottom: 5px; }
    .wx-link-list { margin: 16px 0; border: 1px solid ${options.primaryBorder}; border-radius: 14px; padding: 8px 14px; background: ${options.background}; }
    .wx-link-list a { display: block; padding: 10px 0; border-bottom: 1px solid ${options.primaryBorder}; }
    .wx-link-list a:last-child { border-bottom: 0; }
    .wx-media { margin: 16px 0; border-radius: 14px; padding: 14px; background: ${options.primarySoft}; }
    .wx-media-placeholder { display: flex; align-items: center; justify-content: center; min-height: 96px; border: 1px dashed ${options.accent}; border-radius: 12px; color: ${options.primary}; background: ${options.background}; }
  `;
}

export const themePresets: ThemePreset[] = [
  {
    id: 'business-clean',
    name: '简洁商务',
    description: '企业公告、行业观察、产品更新',
    primaryColor: '#2563eb',
    textColor: '#1f2937',
    backgroundColor: '#ffffff',
    css: createThemeCss({ text: '#1f2937', background: '#ffffff', muted: '#475569', primary: '#2563eb', primarySoft: '#eff6ff', primaryBorder: '#dbeafe', accent: '#93c5fd', codeBackground: '#0f172a', codeText: '#e2e8f0', title: '#111827' })
  },
  {
    id: 'knowledge-tutorial',
    name: '知识教程',
    description: '教程、方法论、结构化长文',
    primaryColor: '#059669',
    textColor: '#263238',
    backgroundColor: '#ffffff',
    css: createThemeCss({ text: '#263238', background: '#ffffff', muted: '#166534', primary: '#059669', primarySoft: '#ecfdf5', primaryBorder: '#a7f3d0', accent: '#34d399', codeBackground: '#052e24', codeText: '#d1fae5', title: '#064e3b' })
  },
  {
    id: 'brand-marketing',
    name: '品牌营销',
    description: '活动推广、产品介绍、转化引导',
    primaryColor: '#dc2626',
    textColor: '#292524',
    backgroundColor: '#fffaf7',
    css: createThemeCss({ text: '#292524', background: '#fffaf7', muted: '#7f1d1d', primary: '#dc2626', primarySoft: '#fff1f2', primaryBorder: '#fecdd3', accent: '#fb7185', codeBackground: '#451a1a', codeText: '#fee2e2', title: '#991b1b' })
  },
  {
    id: 'academic-purple',
    name: '学术紫调',
    description: '深度研究、读书笔记、知识专栏',
    primaryColor: '#7c3aed',
    textColor: '#2e293b',
    backgroundColor: '#ffffff',
    css: createThemeCss({ text: '#2e293b', background: '#ffffff', muted: '#5b21b6', primary: '#7c3aed', primarySoft: '#f5f3ff', primaryBorder: '#ddd6fe', accent: '#a78bfa', codeBackground: '#2e1065', codeText: '#ede9fe', title: '#4c1d95' })
  },
  {
    id: 'warm-blog',
    name: '暖橙博客',
    description: '个人随笔、经验复盘、生活方式',
    primaryColor: '#ea580c',
    textColor: '#3f2f24',
    backgroundColor: '#fffaf3',
    css: createThemeCss({ text: '#3f2f24', background: '#fffaf3', muted: '#9a3412', primary: '#ea580c', primarySoft: '#fff7ed', primaryBorder: '#fed7aa', accent: '#fb923c', codeBackground: '#431407', codeText: '#ffedd5', title: '#7c2d12' })
  },
  {
    id: 'fresh-nature',
    name: '清新自然',
    description: '健康生活、环保公益、自然科普',
    primaryColor: '#0f766e',
    textColor: '#203230',
    backgroundColor: '#fbfffd',
    css: createThemeCss({ text: '#203230', background: '#fbfffd', muted: '#115e59', primary: '#0f766e', primarySoft: '#f0fdfa', primaryBorder: '#99f6e4', accent: '#2dd4bf', codeBackground: '#134e4a', codeText: '#ccfbf1', title: '#134e4a' })
  },
  {
    id: 'tech-indigo',
    name: '科技蓝紫',
    description: 'AI、SaaS、技术趋势、产品分析',
    primaryColor: '#4f46e5',
    textColor: '#20233a',
    backgroundColor: '#f8fbff',
    css: createThemeCss({ text: '#20233a', background: '#f8fbff', muted: '#3730a3', primary: '#4f46e5', primarySoft: '#eef2ff', primaryBorder: '#c7d2fe', accent: '#818cf8', codeBackground: '#111827', codeText: '#c7d2fe', title: '#312e81' })
  },
  {
    id: 'mono-editorial',
    name: '黑白刊物',
    description: '新闻评论、人物专访、严肃观点',
    primaryColor: '#111827',
    textColor: '#1f2937',
    backgroundColor: '#ffffff',
    css: createThemeCss({ text: '#1f2937', background: '#ffffff', muted: '#4b5563', primary: '#111827', primarySoft: '#f3f4f6', primaryBorder: '#d1d5db', accent: '#6b7280', codeBackground: '#111827', codeText: '#f9fafb', title: '#030712' })
  }
];

export function getThemeById(themeId: string): ThemePreset {
  return themePresets.find((theme) => theme.id === themeId) ?? themePresets[0];
}
