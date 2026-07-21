export type ArticleStatus = 'draft' | 'ready';

export interface ArticleDraft {
  id: string;
  title: string;
  summary: string;
  contentHtml: string;
  plainText: string;
  themeId: string;
  status: ArticleStatus;
  updatedAt: string;
  version: number;
}

export interface ArticleVersion {
  id: string;
  articleId: string;
  title: string;
  contentHtml: string;
  createdAt: string;
  source: 'manual' | 'autosave' | 'ai';
}

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  primaryColor: string;
  textColor: string;
  backgroundColor: string;
  css: string;
}

export interface BlockTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  icon: string;
  html: string;
}

export type AITaskType = 'polish' | 'continue' | 'titles' | 'summary' | 'outline' | 'layout';

export interface AICommand {
  type: AITaskType;
  name: string;
  description: string;
}

export interface AIResult {
  type: AITaskType;
  content: string;
  createdAt: string;
}

export type AIChatRole = 'user' | 'assistant';

export type AIStyleBlockType = 'card' | 'quote' | 'alert' | 'steps' | 'summary';

export interface AIChatMessage {
  id: string;
  role: AIChatRole;
  content: string;
  createdAt: string;
  styleType?: AIStyleBlockType;
}

export interface ExportCheckIssue {
  level: 'info' | 'warning' | 'error';
  message: string;
}

export interface ExportResult {
  html: string;
  issues: ExportCheckIssue[];
  generatedAt: string;
}

export interface EditorAdapter {
  mount(target: HTMLElement, initialHtml: string, onChange: (html: string) => void): Promise<void>;
  getHTML(): string;
  setHTML(html: string): void;
  insertHTML(html: string): void;
  destroy(): void;
}
