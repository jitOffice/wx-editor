import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const outputDir = join(root, 'public/vendor/jitword');
const apiBaseUrl = 'https://api.github.com/repos/jitOffice/jitword-sdk/contents/cdn';

const assets = [
  'arco.css',
  'px-editor.css',
  'vue.global.prod.js',
  'arco-vue.min.js',
  'arco-vue-icon.min.js',
  'echarts.min.js',
  'mind-elixir.js',
  'px-editor.standalone.js',
  'vendor/exceljs.min.js',
  'vendor/vue-demi.iife.js',
  'vendor/vue-office-pptx.umd.js'
];

async function downloadAsset(assetPath) {
  const url = `${apiBaseUrl}/${assetPath}?ref=main`;
  const response = await fetch(url, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'wx-ai-editor-assets-downloader'
    }
  });
  if (!response.ok) {
    throw new Error(`下载失败 ${response.status}: ${url}`);
  }

  const payload = await response.json();
  let content = typeof payload.content === 'string' ? payload.content : '';
  let encoding = payload.encoding;

  if ((!content || encoding === 'none') && typeof payload.git_url === 'string') {
    const blobResponse = await fetch(payload.git_url, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'wx-ai-editor-assets-downloader'
      }
    });
    if (!blobResponse.ok) {
      throw new Error(`Git Blob 下载失败 ${blobResponse.status}: ${payload.git_url}`);
    }
    const blobPayload = await blobResponse.json();
    content = typeof blobPayload.content === 'string' ? blobPayload.content : '';
    encoding = blobPayload.encoding;
  }

  if (!content || encoding !== 'base64') {
    throw new Error(`GitHub API 未返回 base64 文件内容: ${assetPath}`);
  }

  const buffer = Buffer.from(content.replace(/\n/g, ''), 'base64');
  const outputPath = join(outputDir, assetPath);
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, buffer);
  console.log(`saved ${assetPath} ${(buffer.length / 1024).toFixed(1)} KB`);
}

await mkdir(outputDir, { recursive: true });
for (const asset of assets) {
  await downloadAsset(asset);
}
