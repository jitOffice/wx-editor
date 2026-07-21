import { computed, ref, toRaw } from 'vue';
import { defineStore } from 'pinia';
import { getThemeById, themePresets } from '@/data/themePresets';
import { stripHtml } from '@/services/aiService';
import { readIndexedDbValue, writeIndexedDbValue } from '@/services/indexedDbStorage';
import { normalizeWechatContent } from '@/services/wechatExporter';
import type { ArticleDraft, ArticleVersion } from '@/types';

const storageKey = 'wx-ai-editor:drafts';
const versionStorageKey = 'wx-ai-editor:versions';
const activeDraftStorageKey = 'wx-ai-editor:active-draft-id';

const defaultHtml = `
  <h1>JitWord：面向团队协作的 AI 文档编辑器</h1>
  <p>JitWord 是一款面向知识创作、团队协同和 AI 辅助写作的在线文档编辑器，提供类 Office 的编辑体验、多人协作能力和智能内容生成能力。</p>
  <section class="wx-card" data-wx-block="card" style="margin: 16px 0; border: 1px solid #dbeafe; border-radius: 14px; padding: 16px; background: #eff6ff;">
    <h2 style="margin: 0 0 10px; font-size: 20px; line-height: 1.4;">为什么选择 JitWord</h2>
    <p style="margin: 0 0 8px; line-height: 1.8;">它把文档编辑、实时协同、AI 创作和内容资产管理整合在一个工作台中，适合产品方案、运营文案、公众号文章、知识库和团队资料沉淀。</p>
  </section>
  <h2>核心能力</h2>
  <ul class="wx-steps" data-wx-block="steps" style="margin: 18px 0; padding-left: 0; list-style: none;">
    <li style="margin: 0 0 12px; border: 1px solid #dbeafe; border-radius: 12px; padding: 12px 14px; background: #ffffff;"><strong>专业编辑体验：</strong>支持标题、段落、列表、表格、图片等常见富文本内容，降低团队写作门槛。</li>
    <li style="margin: 0 0 12px; border: 1px solid #dbeafe; border-radius: 12px; padding: 12px 14px; background: #ffffff;"><strong>协同创作：</strong>多人可以围绕同一篇文档完成构思、修改、评审和发布准备。</li>
    <li style="margin: 0 0 12px; border: 1px solid #dbeafe; border-radius: 12px; padding: 12px 14px; background: #ffffff;"><strong>AI 辅助：</strong>可用于生成大纲、润色段落、提炼摘要和优化表达，让内容生产更高效。</li>
  </ul>
  <blockquote class="wx-quote" data-wx-block="quote" style="margin: 16px 0; border-left: 4px solid #93c5fd; padding: 12px 15px; color: #475569; background: #f8fafc;">
    <p style="margin: 0; line-height: 1.8;">JitWord 协同 AI 文档让内容从“一个人写完”变成“团队共同打磨”，并让 AI 参与到创作流程的每一个关键节点。</p>
  </blockquote>
  <h2>在公众号编辑器中的使用方式</h2>
  <p>你可以在左侧选择主题和样式块，在中间使用 JitWord 编辑正文，在右侧通过 AI 助手生成内容、预览移动端效果，并一键复制适配微信公众号的 HTML。</p>
`;

function createDefaultDraft(): ArticleDraft {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    title: 'JitWord 协同 AI 文档介绍',
    summary: '介绍 JitWord 的协同编辑、AI 辅助写作与公众号内容创作工作流。',
    contentHtml: defaultHtml,
    plainText: stripHtml(defaultHtml),
    themeId: themePresets[0].id,
    status: 'draft',
    updatedAt: now,
    version: 1
  };
}

function readLegacyJson<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}

async function readDraftsFromStorage(): Promise<ArticleDraft[]> {
  const indexedDrafts = await readIndexedDbValue<ArticleDraft[]>(storageKey).catch(() => undefined);
  if (indexedDrafts?.length) return indexedDrafts;

  const legacyDrafts = readLegacyJson<ArticleDraft[]>(storageKey);
  if (legacyDrafts?.length) {
    const migrated = await writeIndexedDbValue(storageKey, legacyDrafts)
      .then(() => true)
      .catch(() => false);
    if (migrated) localStorage.removeItem(storageKey);
    return legacyDrafts;
  }

  return [createDefaultDraft()];
}

async function readVersionsFromStorage(): Promise<ArticleVersion[]> {
  const indexedVersions = await readIndexedDbValue<ArticleVersion[]>(versionStorageKey).catch(() => undefined);
  if (indexedVersions) return indexedVersions;

  const legacyVersions = readLegacyJson<ArticleVersion[]>(versionStorageKey);
  if (legacyVersions) {
    const migrated = await writeIndexedDbValue(versionStorageKey, legacyVersions)
      .then(() => true)
      .catch(() => false);
    if (migrated) localStorage.removeItem(versionStorageKey);
    return legacyVersions;
  }

  return [];
}

function toStorageValue<T>(value: T): T {
  return JSON.parse(JSON.stringify(toRaw(value))) as T;
}

export const useArticleStore = defineStore('article', () => {
  const drafts = ref<ArticleDraft[]>([createDefaultDraft()]);
  const versions = ref<ArticleVersion[]>([]);
  const activeDraftId = ref(drafts.value[0].id);
  const saveStatus = ref('正在加载本地数据');
  const isHydrated = ref(false);

  const activeDraft = computed(() => drafts.value.find((draft: ArticleDraft) => draft.id === activeDraftId.value) ?? drafts.value[0]);
  const activeTheme = computed(() => getThemeById(activeDraft.value.themeId));
  const activeVersions = computed(() => versions.value.filter((version: ArticleVersion) => version.articleId === activeDraft.value.id));

  void hydrate();

  async function hydrate(): Promise<void> {
    try {
      const [storedDrafts, storedVersions, storedActiveDraftId] = await Promise.all([
        readDraftsFromStorage(),
        readVersionsFromStorage(),
        readIndexedDbValue<string>(activeDraftStorageKey).catch(() => undefined)
      ]);
      drafts.value = storedDrafts.length > 0 ? storedDrafts : [createDefaultDraft()];
      versions.value = storedVersions.slice(0, 30);
      activeDraftId.value = storedActiveDraftId && drafts.value.some((draft) => draft.id === storedActiveDraftId) ? storedActiveDraftId : drafts.value[0].id;
      isHydrated.value = true;
      saveStatus.value = '已加载 IndexedDB 数据';
      await persist();
    } catch {
      isHydrated.value = true;
      saveStatus.value = 'IndexedDB 不可用，当前使用 localStorage 备用存储';
    }
  }

  async function persist(): Promise<void> {
    try {
      await Promise.all([
        writeIndexedDbValue(storageKey, toStorageValue(drafts.value)),
        writeIndexedDbValue(versionStorageKey, toStorageValue(versions.value.slice(0, 30))),
        writeIndexedDbValue(activeDraftStorageKey, activeDraftId.value)
      ]);
      saveStatus.value = `已保存到 IndexedDB ${new Date().toLocaleTimeString()}`;
    } catch {
      const savedToFallback = persistToFallbackStorage();
      saveStatus.value = savedToFallback ? `IndexedDB 不可用，已保存到 localStorage ${new Date().toLocaleTimeString()}` : '保存失败：当前浏览器限制本地持久化';
    }
  }

  function persistToFallbackStorage(): boolean {
    try {
      localStorage.setItem(storageKey, JSON.stringify(toStorageValue(drafts.value)));
      localStorage.setItem(versionStorageKey, JSON.stringify(toStorageValue(versions.value.slice(0, 30))));
      localStorage.setItem(activeDraftStorageKey, JSON.stringify(activeDraftId.value));
      return true;
    } catch {
      return false;
    }
  }

  function updateContent(contentHtml: string): void {
    const draft = activeDraft.value;
    const normalizedHtml = normalizeWechatContent(contentHtml);
    draft.contentHtml = normalizedHtml;
    draft.plainText = stripHtml(normalizedHtml);
    draft.updatedAt = new Date().toISOString();
    draft.version += 1;
    void persist();
  }

  function updateTitle(title: string): void {
    activeDraft.value.title = title;
    activeDraft.value.updatedAt = new Date().toISOString();
    void persist();
  }

  function updateTheme(themeId: string): void {
    activeDraft.value.themeId = themeId;
    activeDraft.value.contentHtml = normalizeWechatContent(activeDraft.value.contentHtml);
    activeDraft.value.plainText = stripHtml(activeDraft.value.contentHtml);
    activeDraft.value.updatedAt = new Date().toISOString();
    void persist();
  }

  function createDraft(): void {
    const draft = createDefaultDraft();
    draft.title = '未命名文章';
    draft.contentHtml = '<h1>未命名文章</h1><p>从这里开始写作。</p>';
    draft.plainText = stripHtml(draft.contentHtml);
    drafts.value.unshift(draft);
    activeDraftId.value = draft.id;
    void persist();
  }

  function selectDraft(draftId: string): void {
    activeDraftId.value = draftId;
    void persist();
  }

  function deleteDraft(draftId: string): void {
    if (drafts.value.length <= 1) {
      saveStatus.value = '至少保留一篇文章';
      return;
    }

    const deleteIndex = drafts.value.findIndex((draft) => draft.id === draftId);
    if (deleteIndex < 0) return;

    drafts.value.splice(deleteIndex, 1);
    versions.value = versions.value.filter((version) => version.articleId !== draftId);

    if (activeDraftId.value === draftId) {
      activeDraftId.value = drafts.value[Math.min(deleteIndex, drafts.value.length - 1)].id;
    }

    void persist();
  }

  function createVersion(source: ArticleVersion['source'] = 'manual'): void {
    const draft = activeDraft.value;
    versions.value.unshift({
      id: crypto.randomUUID(),
      articleId: draft.id,
      title: draft.title,
      contentHtml: draft.contentHtml,
      createdAt: new Date().toISOString(),
      source
    });
    void persist();
  }

  function insertHtml(html: string): void {
    updateContent(`${activeDraft.value.contentHtml}${html}`);
  }

  return {
    drafts,
    versions,
    activeDraftId,
    saveStatus,
    isHydrated,
    activeDraft,
    activeTheme,
    activeVersions,
    createDraft,
    selectDraft,
    deleteDraft,
    updateContent,
    updateTitle,
    updateTheme,
    createVersion,
    insertHtml
  };
});
