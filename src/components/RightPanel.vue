<script setup lang="ts">
import { computed, ref } from 'vue';
import { aiStyleOptions, createAIMessageHtml, createAIStyledHtml, generateAIChatReply } from '@/services/aiService';
import { requestEditorHtmlInsert } from '@/services/editorCommands';
import { ensureWechatImagesHosted, hasLocalImagesInHtml } from '@/services/imageHostingService';
import { getAIConfig, getImageHostingConfig, saveAIConfig, saveImageHostingConfig } from '@/services/runtimeConfig';
import { copyWechatHtml, exportForWechat } from '@/services/wechatExporter';
import { useArticleStore } from '@/stores/articleStore';
import type { RuntimeAIConfig, RuntimeImageHostingConfig } from '@/services/runtimeConfig';
import type { AIChatMessage, AIStyleBlockType } from '@/types';

const articleStore = useArticleStore();
const activeTab = ref<'ai' | 'preview'>('ai');
const isGenerating = ref(false);
const isCopying = ref(false);
const copyStatus = ref('');
const configStatus = ref('');
const chatInput = ref('');
const selectedStyleType = ref<AIStyleBlockType>('card');
const isStylePickerOpen = ref(false);
const isComposingInput = ref(false);
const isConfigOpen = ref(false);
const aiConfigForm = ref<RuntimeAIConfig>(getAIConfig());
const imageConfigForm = ref<RuntimeImageHostingConfig>(getImageHostingConfig());
const welcomeMessageId = crypto.randomUUID();
const chatMessages = ref<AIChatMessage[]>([
  {
    id: welcomeMessageId,
    role: 'assistant',
    content: '你好，我可以通过对话帮你生成公众号文章内容。先在下方选择一种已有样式块，再告诉我你想写什么；生成后可以一键复制或插入到编辑器当前光标位置。',
    createdAt: new Date().toISOString(),
    styleType: 'card'
  }
]);

const exportResult = computed(() => exportForWechat(articleStore.activeDraft.contentHtml, articleStore.activeTheme));
const hasLocalImages = computed(() => hasLocalImagesInHtml(exportResult.value.html));
const selectedStyleOption = computed(() => aiStyleOptions.find((style) => style.type === selectedStyleType.value) ?? aiStyleOptions[0]);
const latestAssistantMessage = computed(() => [...chatMessages.value].reverse().find((message) => message.role === 'assistant' && message.id !== welcomeMessageId));

function switchTab(tab: 'ai' | 'preview'): void {
  activeTab.value = tab;
  isConfigOpen.value = false;
  isStylePickerOpen.value = false;
}

function renderAIMessage(message: AIChatMessage): string {
  if (message.role === 'user') return escapeTextAsHtml(message.content);
  return createAIMessageHtml(message.content, message.styleType ?? 'card');
}

function handleComposerKeydown(event: KeyboardEvent): void {
  if (event.isComposing || isComposingInput.value) return;
  event.preventDefault();
  void sendChatMessage();
}

function escapeTextAsHtml(text: string): string {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `<p>${line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;')}</p>`)
    .join('') || '<p></p>';
}

function selectStyleType(styleType: AIStyleBlockType): void {
  selectedStyleType.value = styleType;
  isStylePickerOpen.value = false;
}

function openConfig(): void {
  aiConfigForm.value = getAIConfig();
  imageConfigForm.value = getImageHostingConfig();
  configStatus.value = '';
  isConfigOpen.value = true;
}

function saveRuntimeConfig(): void {
  aiConfigForm.value = saveAIConfig(aiConfigForm.value);
  imageConfigForm.value = saveImageHostingConfig(imageConfigForm.value);
  configStatus.value = '配置已保存，后续 AI 生成和图片复制会立即使用新配置。';
}

async function sendChatMessage(prompt = chatInput.value): Promise<void> {
  const normalizedPrompt = prompt.trim();
  if (!normalizedPrompt || isGenerating.value) return;

  const userMessage: AIChatMessage = {
    id: crypto.randomUUID(),
    role: 'user',
    content: normalizedPrompt,
    createdAt: new Date().toISOString()
  };
  chatMessages.value.push(userMessage);
  chatInput.value = '';
  isGenerating.value = true;

  try {
    const reply = await generateAIChatReply(normalizedPrompt, articleStore.activeDraft.contentHtml, chatMessages.value);
    chatMessages.value.push({
      id: crypto.randomUUID(),
      role: 'assistant',
      content: reply,
      createdAt: new Date().toISOString(),
      styleType: selectedStyleType.value
    });
  } catch (error) {
    chatMessages.value.push({
      id: crypto.randomUUID(),
      role: 'assistant',
      content: error instanceof Error ? error.message : 'AI 生成失败，请稍后再试。',
      createdAt: new Date().toISOString(),
      styleType: selectedStyleType.value
    });
  } finally {
    isGenerating.value = false;
  }
}

function insertAIMessage(message: AIChatMessage): void {
  if (message.role !== 'assistant') return;
  requestEditorHtmlInsert(createAIStyledHtml(message.content, message.styleType ?? selectedStyleType.value));
}

async function copyAIMessage(message: AIChatMessage): Promise<void> {
  if (message.role !== 'assistant') return;
  copyStatus.value = '正在复制 AI 内容';
  try {
    await copyWechatHtml(createAIStyledHtml(message.content, message.styleType ?? selectedStyleType.value));
    copyStatus.value = 'AI 内容已复制';
  } catch (error) {
    copyStatus.value = error instanceof Error ? error.message : '复制失败，请手动复制';
  }
}

async function copyToWechat(): Promise<void> {
  if (isCopying.value) return;
  isCopying.value = true;
  copyStatus.value = hasLocalImages.value ? '正在上传本地图片到图床，完成后会自动复制' : '正在复制';

  try {
    const hostedResult = await ensureWechatImagesHosted(exportResult.value.html);
    await copyWechatHtml(hostedResult.html);
    copyStatus.value = hostedResult.uploadedCount > 0 ? `已上传 ${hostedResult.uploadedCount} 张图片并复制，可粘贴到公众号后台` : '已复制，可粘贴到公众号后台';
  } catch (error) {
    copyStatus.value = error instanceof Error ? error.message : '复制失败，请手动复制 HTML';
    if (copyStatus.value.includes('图床')) openConfig();
  } finally {
    isCopying.value = false;
  }
}
</script>

<template>
  <aside class="right-panel panel">
    <div class="tab-list">
      <button :class="{ active: activeTab === 'ai' }" type="button" @click="switchTab('ai')">AI 助手</button>
      <button :class="{ active: activeTab === 'preview' }" type="button" @click="switchTab('preview')">预览</button>
      <button class="config-entry-button" type="button" title="配置" aria-label="配置" @click="openConfig">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M19.43 12.98c.04-.32.07-.65.07-.98s-.02-.66-.07-.98l2.11-1.65a.5.5 0 0 0 .12-.64l-2-3.46a.5.5 0 0 0-.6-.22l-2.49 1a7.2 7.2 0 0 0-1.69-.98L14.5 2.42A.5.5 0 0 0 14 2h-4a.5.5 0 0 0-.5.42L9.12 5.07c-.61.24-1.18.56-1.69.98l-2.49-1a.5.5 0 0 0-.6.22l-2 3.46a.5.5 0 0 0 .12.64l2.11 1.65c-.04.32-.08.65-.08.98s.03.66.08.98l-2.11 1.65a.5.5 0 0 0-.12.64l2 3.46c.14.24.42.34.68.22l2.41-.97c.52.4 1.08.73 1.69.98l.38 2.65a.5.5 0 0 0 .5.42h4a.5.5 0 0 0 .5-.42l.38-2.65c.61-.25 1.17-.58 1.69-.98l2.41.97c.26.12.54.02.68-.22l2-3.46a.5.5 0 0 0-.12-.64l-2.11-1.65ZM12 15.5A3.5 3.5 0 1 1 12 8a3.5 3.5 0 0 1 0 7.5Z" />
        </svg>
      </button>
    </div>

    <section v-if="isConfigOpen" class="config-panel-card">
      <div class="section-title-row">
        <h2>AI 与图床配置</h2>
        <button class="ghost-button" type="button" @click="isConfigOpen = false">收起</button>
      </div>

      <div class="config-form-group">
        <h3>AI 模型</h3>
        <label>
          <span>DeepSeek API Key</span>
          <input v-model="aiConfigForm.apiKey" type="password" placeholder="sk-..." autocomplete="off" />
        </label>
        <label>
          <span>API 地址</span>
          <input v-model="aiConfigForm.apiBase" type="text" placeholder="https://api.deepseek.com/chat/completions" />
        </label>
        <label>
          <span>模型名称</span>
          <input v-model="aiConfigForm.model" type="text" placeholder="deepseek-chat" />
        </label>
      </div>

      <div class="config-form-group">
        <h3>公众号图片图床</h3>
        <p class="config-help">复制到公众号前，本地图片会自动上传成线上 https 图片，避免粘贴后破图。</p>
        <div class="config-provider-switch">
          <button :class="{ active: imageConfigForm.provider === 'imgbb' }" type="button" @click="imageConfigForm.provider = 'imgbb'">ImgBB</button>
          <button :class="{ active: imageConfigForm.provider === 'custom' }" type="button" @click="imageConfigForm.provider = 'custom'">自定义接口</button>
        </div>
        <label v-if="imageConfigForm.provider === 'imgbb'">
          <span>ImgBB API Key</span>
          <input v-model="imageConfigForm.imgbbApiKey" type="password" placeholder="填写 ImgBB API Key" autocomplete="off" />
        </label>
        <template v-else>
          <label>
            <span>上传接口地址</span>
            <input v-model="imageConfigForm.customEndpoint" type="text" placeholder="https://your-domain.com/upload" />
          </label>
          <label>
            <span>文件字段名</span>
            <input v-model="imageConfigForm.customField" type="text" placeholder="file" />
          </label>
        </template>
      </div>

      <button class="primary-button" type="button" @click="saveRuntimeConfig">保存配置</button>
      <p v-if="configStatus" class="copy-status">{{ configStatus }}</p>
    </section>

    <section v-if="activeTab === 'ai'" class="panel-section ai-chat-panel">
      <div class="section-title-row">
        <h2>AI 聊天创作</h2>
        <button class="ghost-button" type="button" :disabled="isGenerating" @click="sendChatMessage('请基于当前文章生成一段可直接发布的续写内容')">续写</button>
      </div>

      <div class="ai-style-picker">
        <span>套用已有样式块</span>
        <button class="ai-style-trigger" type="button" @click="isStylePickerOpen = !isStylePickerOpen">
          <span>
            <strong>{{ selectedStyleOption.name }}</strong>
            <small>{{ selectedStyleOption.description }}</small>
          </span>
          <svg :class="{ open: isStylePickerOpen }" viewBox="0 0 24 24" aria-hidden="true">
            <path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
        <div v-if="isStylePickerOpen" class="ai-style-menu">
          <button
            v-for="style in aiStyleOptions"
            :key="style.type"
            :class="['ai-style-option', { active: selectedStyleType === style.type }]"
            type="button"
            @click="selectStyleType(style.type)"
          >
            <strong>{{ style.name }}</strong>
            <small>{{ style.description }}</small>
          </button>
        </div>
      </div>

      <div class="ai-chat-list">
        <article v-for="message in chatMessages" :key="message.id" :class="['ai-message', message.role]">
          <strong>{{ message.role === 'user' ? '你' : 'JitWord AI助手' }}</strong>
          <div class="ai-message-content" v-html="renderAIMessage(message)"></div>
          <div v-if="message.role === 'assistant' && message.id !== welcomeMessageId" class="ai-message-actions">
            <button class="ghost-button" type="button" @click="copyAIMessage(message)">复制</button>
            <button class="primary-button" type="button" @mousedown.prevent @click="insertAIMessage(message)">插入光标处</button>
          </div>
        </article>
        <p v-if="isGenerating" class="ai-typing">AI 正在生成内容...</p>
      </div>

      <div class="ai-chat-composer">
        <textarea
          v-model="chatInput"
          rows="3"
          placeholder="例如：帮我写一段关于 AI 提升公众号排版效率的内容"
          @compositionstart="isComposingInput = true"
          @compositionend="isComposingInput = false"
          @keydown.enter.exact="handleComposerKeydown"
        ></textarea>
        <button class="primary-button" type="button" :disabled="isGenerating || !chatInput.trim()" @click="sendChatMessage()">发送</button>
      </div>
      <p v-if="copyStatus" class="copy-status">{{ copyStatus }}</p>
      <p v-if="latestAssistantMessage" class="empty-text">提示：插入前请先在编辑器中点击目标位置。</p>
    </section>

    <section v-else-if="activeTab === 'preview'" class="panel-section preview-section">
      <div class="section-title-row">
        <h2>预览</h2>
        <button class="primary-button" type="button" :disabled="isCopying" @click="copyToWechat">{{ isCopying ? '处理中' : '复制' }}</button>
      </div>
      <p v-if="copyStatus" class="copy-status">{{ copyStatus }}</p>

      <div v-if="hasLocalImages" class="image-hosting-tip">
        <strong>检测到本地图片</strong>
        <span>复制时会先上传到图床并替换为公众号可显示的 https 图片。</span>
        <button class="ghost-button" type="button" @click="openConfig">配置图床</button>
      </div>

      <div v-if="exportResult.issues.length > 0" class="issue-list">
        <p v-for="issue in exportResult.issues" :key="issue.message" :class="['issue', issue.level]">
          {{ issue.message }}
        </p>
      </div>

      <div class="phone-preview" v-html="exportResult.html"></div>
      <details class="html-output">
        <summary>查看导出 HTML</summary>
        <textarea readonly :value="exportResult.html"></textarea>
      </details>
    </section>
  </aside>
</template>
