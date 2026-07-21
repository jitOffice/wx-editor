<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import EditorShell from '@/components/EditorShell.vue';
import RightPanel from '@/components/RightPanel.vue';
import SidebarPanel from '@/components/SidebarPanel.vue';
import { useArticleStore } from '@/stores/articleStore';

const articleStore = useArticleStore();
const wordCount = computed(() => articleStore.activeDraft.plainText.length);
const githubStars = ref<number | undefined>();
const githubStarsLabel = computed(() => githubStars.value === undefined ? 'Stars' : formatGitHubStars(githubStars.value));

onMounted(() => {
  void fetchGitHubStars();
});

async function fetchGitHubStars(): Promise<void> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch('https://api.github.com/repos/jitOffice/wx-editor', { signal: controller.signal });
    if (!response.ok) return;
    const payload = await response.json() as { stargazers_count?: number };
    githubStars.value = typeof payload.stargazers_count === 'number' ? payload.stargazers_count : undefined;
  } catch {
    githubStars.value = undefined;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

function formatGitHubStars(count: number): string {
  if (count >= 1000) return `${(count / 1000).toFixed(count >= 10000 ? 0 : 1)}k`;
  return String(count);
}

function saveVersion(): void {
  articleStore.createVersion('manual');
}
</script>

<template>
  <div class="app-shell">
    <header class="topbar">
      <div class="brand-strip">
        <strong>微信文章 AI 编辑器</strong>
        <input
          class="topbar-title-input"
          :value="articleStore.activeDraft.title"
          placeholder="输入文章标题"
          @input="articleStore.updateTitle(($event.target as HTMLInputElement).value)"
        />
        <button class="primary-button topbar-save-button" type="button" @click="saveVersion">保存</button>
      </div>
      <div class="topbar-actions">
        <span class="status-pill">{{ articleStore.saveStatus }}</span>
        <span class="status-pill">{{ wordCount }} 字</span>
        <a class="jitword-link-button" href="https://jitword.com" target="_blank" rel="noopener noreferrer" aria-label="打开 JitWord 协同 AI 文档官网">
          <span class="jitword-link-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" focusable="false">
              <path d="M5 4.75A2.75 2.75 0 0 1 7.75 2h8.5A2.75 2.75 0 0 1 19 4.75v14.5A2.75 2.75 0 0 1 16.25 22h-8.5A2.75 2.75 0 0 1 5 19.25V4.75Zm2.75-.25a.25.25 0 0 0-.25.25v14.5c0 .14.11.25.25.25h8.5c.14 0 .25-.11.25-.25V4.75a.25.25 0 0 0-.25-.25h-8.5Zm2 3h4.5a1.25 1.25 0 1 1 0 2.5h-4.5a1.25 1.25 0 1 1 0-2.5Zm0 4h4.5a1.25 1.25 0 1 1 0 2.5h-4.5a1.25 1.25 0 1 1 0-2.5Zm0 4h2.5a1.25 1.25 0 1 1 0 2.5h-2.5a1.25 1.25 0 1 1 0-2.5Z" />
            </svg>
          </span>
          <span>由JitWord协同AI文档引擎驱动</span>
        </a>
        <a class="github-link-button" href="https://github.com/jitOffice/wx-editor" target="_blank" rel="noopener noreferrer" aria-label="打开 wx-editor GitHub 仓库">
          <span class="github-link-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" focusable="false">
              <path d="M12 .75a11.25 11.25 0 0 0-3.56 21.92c.56.1.77-.24.77-.54v-1.9c-3.13.68-3.8-1.35-3.8-1.35-.51-1.3-1.25-1.65-1.25-1.65-1.02-.7.08-.68.08-.68 1.13.08 1.72 1.16 1.72 1.16 1 .1 2.63.71 3.27-.73.1-.73.39-1.23.71-1.51-2.5-.28-5.13-1.25-5.13-5.56 0-1.23.44-2.23 1.16-3.02-.12-.28-.5-1.43.11-2.98 0 0 .95-.3 3.1 1.15a10.72 10.72 0 0 1 5.64 0c2.15-1.45 3.1-1.15 3.1-1.15.61 1.55.23 2.7.11 2.98.72.79 1.16 1.79 1.16 3.02 0 4.32-2.63 5.27-5.14 5.55.4.35.76 1.04.76 2.1v3.11c0 .3.2.65.77.54A11.25 11.25 0 0 0 12 .75Z" />
            </svg>
          </span>
          <span>GitHub</span>
          <span class="github-star-count">{{ githubStarsLabel }}</span>
        </a>
      </div>
    </header>

    <main class="workspace">
      <SidebarPanel />
      <EditorShell />
      <RightPanel />
    </main>
  </div>
</template>
