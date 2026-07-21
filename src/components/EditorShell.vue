<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { createJitWordAdapter } from '@/services/jitwordAdapter';
import { onEditorHtmlInsert } from '@/services/editorCommands';
import { useArticleStore } from '@/stores/articleStore';
import type { EditorAdapter } from '@/types';

const articleStore = useArticleStore();
const editorRoot = ref<HTMLElement>();
let adapter: EditorAdapter | undefined;
let isApplyingExternalChange = false;
let stopInsertListener: (() => void) | undefined;

const editorThemeCss = computed(() => `${articleStore.activeTheme.css}\n.editor-canvas.fallback-editor { background: ${articleStore.activeTheme.backgroundColor}; color: ${articleStore.activeTheme.textColor}; }`);

function scrollEditorToTop(): void {
  const root = editorRoot.value;
  if (!root) return;

  root.scrollTop = 0;
  root.querySelectorAll<HTMLElement>('.main-content-area, .editor-scroll-container, [class*="scroll"], [class*="Scroll"]').forEach((element) => {
    element.scrollTop = 0;
  });
}

onMounted(async () => {
  if (!editorRoot.value) return;
  adapter = await createJitWordAdapter();
  await adapter.mount(editorRoot.value, articleStore.activeDraft.contentHtml, (html) => {
    if (isApplyingExternalChange) return;
    articleStore.updateContent(html);
  });
  stopInsertListener = onEditorHtmlInsert((html) => {
    if (!adapter) return;
    adapter.insertHTML(html);
    articleStore.updateContent(adapter.getHTML());
  });
});

onBeforeUnmount(() => {
  stopInsertListener?.();
  adapter?.destroy();
});

watch(
  () => articleStore.activeDraft.id,
  async () => {
    await nextTick();
    isApplyingExternalChange = true;
    adapter?.setHTML(articleStore.activeDraft.contentHtml);
    isApplyingExternalChange = false;
    await nextTick();
    scrollEditorToTop();
  }
);

watch(
  () => articleStore.activeDraft.contentHtml,
  (contentHtml) => {
    if (!adapter) return;
    if (adapter.getHTML() === contentHtml) return;
    isApplyingExternalChange = true;
    adapter.setHTML(contentHtml);
    isApplyingExternalChange = false;
  }
);

</script>

<template>
  <section class="editor-pane panel">
    <component :is="'style'">{{ editorThemeCss }}</component>
    <div ref="editorRoot" class="editor-canvas"></div>
  </section>
</template>
