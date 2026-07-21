<script setup lang="ts">
import { ref } from 'vue';
import { blockTemplates } from '@/data/blockTemplates';
import { themePresets } from '@/data/themePresets';
import { requestEditorHtmlInsert } from '@/services/editorCommands';
import { useArticleStore } from '@/stores/articleStore';
import type { ArticleDraft } from '@/types';

const articleStore = useArticleStore();
const activeTab = ref<'articles' | 'blocks'>('articles');
const themePickerOpen = ref(false);
const pendingDeleteDraft = ref<ArticleDraft>();

const blockIcons: Record<string, string> = {
  quote: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.17 6A5.17 5.17 0 0 0 2 11.17V18h8v-8H6.06A1.17 1.17 0 0 1 7.17 8.83V6Zm10 0A5.17 5.17 0 0 0 12 11.17V18h8v-8h-3.94a1.17 1.17 0 0 1 1.11-1.17V6Z"/></svg>',
  card: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.75A2.75 2.75 0 0 1 6.75 3h10.5A2.75 2.75 0 0 1 20 5.75v12.5A2.75 2.75 0 0 1 17.25 21H6.75A2.75 2.75 0 0 1 4 18.25V5.75Zm3 1.75v2h10v-2H7Zm0 5v1.5h10v-1.5H7Zm0 4v1.5h6v-1.5H7Z"/></svg>',
  alert: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a1.8 1.8 0 0 1 1.58.94l7.2 13.2A1.9 1.9 0 0 1 19.12 20H4.88a1.9 1.9 0 0 1-1.66-2.86l7.2-13.2A1.8 1.8 0 0 1 12 3Zm0 5a1 1 0 0 0-1 1v4a1 1 0 1 0 2 0V9a1 1 0 0 0-1-1Zm0 8.2a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2Z"/></svg>',
  steps: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5a3 3 0 1 1 2.83 4H18a1 1 0 1 1 0 2H7a5 5 0 1 1 4.58-7H18a1 1 0 1 1 0 2H9.83A3 3 0 0 1 7 5Zm0 10a3 3 0 1 1-2.83 4H6a1 1 0 1 0 0-2H4.17A3 3 0 0 1 7 15Zm6 2h5a1 1 0 1 1 0 2h-5a1 1 0 1 1 0-2Z"/></svg>',
  timeline: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4a2 2 0 0 1 1 3.73V11h8.27a2 2 0 1 1 0 2H8v3.27A2 2 0 1 1 6 16.27V7.73A2 2 0 0 1 7 4Zm11 6a2 2 0 0 1 1.73 1H20a1 1 0 1 1 0 2h-.27A2 2 0 1 1 18 10Z"/></svg>',
  grid: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h5A1.5 1.5 0 0 1 12 5.5v5a1.5 1.5 0 0 1-1.5 1.5h-5A1.5 1.5 0 0 1 4 10.5v-5Zm8 8A1.5 1.5 0 0 1 13.5 12h5a1.5 1.5 0 0 1 1.5 1.5v5a1.5 1.5 0 0 1-1.5 1.5h-5a1.5 1.5 0 0 1-1.5-1.5v-5ZM4 13.5A1.5 1.5 0 0 1 5.5 12h3A1.5 1.5 0 0 1 10 13.5v5A1.5 1.5 0 0 1 8.5 20h-3A1.5 1.5 0 0 1 4 18.5v-5ZM14 5.5A1.5 1.5 0 0 1 15.5 4h3A1.5 1.5 0 0 1 20 5.5v3a1.5 1.5 0 0 1-1.5 1.5h-3A1.5 1.5 0 0 1 14 8.5v-3Z"/></svg>',
  link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.59 13.41a1 1 0 0 1 0-1.42l3.17-3.17a3 3 0 0 1 4.24 4.24l-2.12 2.12a3 3 0 0 1-4.24 0 1 1 0 1 0-1.41 1.42 5 5 0 0 0 7.07 0l2.12-2.12a5 5 0 1 0-7.07-7.07l-3.18 3.17a1 1 0 0 0 1.42 1.42Zm2.82-2.82a1 1 0 0 1 0 1.42l-3.17 3.17A3 3 0 1 1 6 10.94l2.12-2.12a3 3 0 0 1 4.24 0 1 1 0 0 0 1.41-1.42 5 5 0 0 0-7.07 0L4.58 9.52a5 5 0 1 0 7.07 7.07l3.18-3.17a1 1 0 0 0-1.42-1.42Z"/></svg>',
  image: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.75 4h12.5A2.75 2.75 0 0 1 21 6.75v10.5A2.75 2.75 0 0 1 18.25 20H5.75A2.75 2.75 0 0 1 3 17.25V6.75A2.75 2.75 0 0 1 5.75 4Zm0 2A.75.75 0 0 0 5 6.75v8.57l3.15-3.15a1 1 0 0 1 1.41 0l2.02 2.02 3.02-3.02a1 1 0 0 1 1.41 0L19 14.16V6.75a.75.75 0 0 0-.75-.75H5.75Zm9.75 3.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z"/></svg>',
  divider: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.75A.75.75 0 0 1 4.75 6h14.5a.75.75 0 0 1 0 1.5H4.75A.75.75 0 0 1 4 6.75ZM4 12a1 1 0 0 1 1-1h14a1 1 0 1 1 0 2H5a1 1 0 0 1-1-1Zm.75 4.5a.75.75 0 0 0 0 1.5h14.5a.75.75 0 0 0 0-1.5H4.75Z"/></svg>',
  code: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.7 7.3a1 1 0 0 1 0 1.4L5.41 12l3.3 3.3a1 1 0 1 1-1.42 1.4l-4-4a1 1 0 0 1 0-1.4l4-4a1 1 0 0 1 1.42 0Zm6.6 0a1 1 0 0 1 1.4 0l4 4a1 1 0 0 1 0 1.4l-4 4a1 1 0 1 1-1.4-1.4l3.29-3.3-3.3-3.3a1 1 0 0 1 0-1.4ZM13.1 5.02a1 1 0 0 1 .88 1.1l-1.1 12a1 1 0 1 1-1.99-.18l1.1-12a1 1 0 0 1 1.11-.92Z"/></svg>',
  summary: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.75 3h10.5A2.75 2.75 0 0 1 20 5.75v12.5A2.75 2.75 0 0 1 17.25 21H6.75A2.75 2.75 0 0 1 4 18.25V5.75A2.75 2.75 0 0 1 6.75 3ZM7 7.5a1 1 0 0 0 1 1h8a1 1 0 1 0 0-2H8a1 1 0 0 0-1 1Zm0 4a1 1 0 0 0 1 1h8a1 1 0 1 0 0-2H8a1 1 0 0 0-1 1Zm1 4a1 1 0 1 0 0 2h5a1 1 0 1 0 0-2H8Z"/></svg>',
  send: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.79 3.21a1 1 0 0 1 .24 1.03l-6 16a1 1 0 0 1-1.84.08l-2.84-6.15-6.15-2.84a1 1 0 0 1 .08-1.84l16-6a1 1 0 0 1 .51-.28ZM7.37 10.5l4.19 1.93 1.93 4.19 4.59-12.25L7.37 10.5Z"/></svg>'
};

function requestDeleteDraft(draft: ArticleDraft): void {
  if (articleStore.drafts.length <= 1) return;
  pendingDeleteDraft.value = draft;
}

function cancelDeleteDraft(): void {
  pendingDeleteDraft.value = undefined;
}

function confirmDeleteDraft(): void {
  if (!pendingDeleteDraft.value) return;
  articleStore.deleteDraft(pendingDeleteDraft.value.id);
  pendingDeleteDraft.value = undefined;
}

defineExpose({ activeTab, themePickerOpen, blockIcons });
</script>

<template>
  <aside class="sidebar panel">
    <div class="sidebar-tabs">
      <button :class="{ active: activeTab === 'articles' }" type="button" @click="activeTab = 'articles'">文章列表</button>
      <button :class="{ active: activeTab === 'blocks' }" type="button" @click="activeTab = 'blocks'">样式块</button>
    </div>

    <section v-if="activeTab === 'articles'" class="panel-section sidebar-tab-panel">
      <div class="section-title-row">
        <h2>文章列表</h2>
        <button class="ghost-button" type="button" @click="articleStore.createDraft">新建</button>
      </div>
      <article
        v-for="draft in articleStore.drafts"
        :key="draft.id"
        class="draft-item"
        :class="{ active: draft.id === articleStore.activeDraftId }"
      >
        <button class="draft-select-button" type="button" @click="articleStore.selectDraft(draft.id)">
          <strong>{{ draft.title }}</strong>
          <span>{{ new Date(draft.updatedAt).toLocaleString() }}</span>
        </button>
        <button
          class="draft-delete-button"
          type="button"
          :disabled="articleStore.drafts.length <= 1"
          :title="articleStore.drafts.length <= 1 ? '至少保留一篇文章' : '删除文章'"
          @click.stop="requestDeleteDraft(draft)"
        >
          删除
        </button>
      </article>
    </section>

    <section v-else class="panel-section sidebar-tab-panel">
      <div class="theme-picker-card">
        <span class="theme-select-label">文章主题</span>
        <button class="theme-picker-trigger" type="button" @click="themePickerOpen = !themePickerOpen">
          <span class="theme-swatch" :style="{ backgroundColor: articleStore.activeTheme.primaryColor }"></span>
          <span class="theme-trigger-copy">
            <strong>{{ articleStore.activeTheme.name }}</strong>
            <small>{{ articleStore.activeTheme.description }}</small>
          </span>
          <span class="theme-chevron" :class="{ open: themePickerOpen }">⌄</span>
        </button>
        <div v-if="themePickerOpen" class="theme-picker-menu">
          <button
            v-for="theme in themePresets"
            :key="theme.id"
            class="theme-option"
            :class="{ active: theme.id === articleStore.activeDraft.themeId }"
            type="button"
            @click="articleStore.updateTheme(theme.id); themePickerOpen = false"
          >
            <span class="theme-swatch" :style="{ backgroundColor: theme.primaryColor }"></span>
            <span>
              <strong>{{ theme.name }}</strong>
              <small>{{ theme.description }}</small>
            </span>
          </button>
        </div>
      </div>

      <div class="style-block-list">
        <button
          v-for="block in blockTemplates"
          :key="block.id"
          class="block-item"
          type="button"
          @mousedown.prevent
          @click="requestEditorHtmlInsert(block.html)"
        >
          <span class="block-icon" v-html="blockIcons[block.icon]"></span>
          <span class="block-copy">
            <strong>{{ block.name }}</strong>
            <span>{{ block.description }}</span>
          </span>
        </button>
      </div>
    </section>

    <div v-if="pendingDeleteDraft" class="confirm-mask" @click.self="cancelDeleteDraft">
      <div class="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-draft-title">
        <h3 id="delete-draft-title">删除文章</h3>
        <p>确定删除「{{ pendingDeleteDraft.title || '未命名文章' }}」吗？删除后无法恢复，对应版本快照也会被清理。</p>
        <div class="confirm-actions">
          <button class="ghost-button" type="button" @click="cancelDeleteDraft">取消</button>
          <button class="danger-button" type="button" @click="confirmDeleteDraft">确认删除</button>
        </div>
      </div>
    </div>
  </aside>
</template>
