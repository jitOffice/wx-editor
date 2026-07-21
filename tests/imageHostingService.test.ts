import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ensureWechatImagesHosted, uploadEditorImage } from '../src/services/imageHostingService';

describe('imageHostingService', () => {
  beforeEach(() => {
    localStorage.clear();
  });
  it('falls back to local data url when no image hosting is configured', async () => {
    const file = new File(['image-content'], 'cover.png', { type: 'image/png' });
    const fetchMock = vi.fn();
    const readAsDataURL = vi.spyOn(FileReader.prototype, 'readAsDataURL').mockImplementation(function readAsDataURL(this: FileReader) {
      Object.defineProperty(this, 'result', { value: 'data:image/png;base64,bW9jaw==' });
      this.onload?.(new ProgressEvent('load') as ProgressEvent<FileReader>);
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await uploadEditorImage(file);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.provider).toBe('local');
    expect(result.isPersistent).toBe(false);
    expect(result.url).toBe('data:image/png;base64,bW9jaw==');
    readAsDataURL.mockRestore();
    vi.unstubAllGlobals();
  });

  it('uploads to custom endpoint when configured', async () => {
    localStorage.setItem('wx-ai-editor:image-hosting-config', JSON.stringify({
      provider: 'custom',
      imgbbApiKey: '',
      customEndpoint: 'https://upload.example.com/image',
      customField: 'asset'
    }));
    const file = new File(['image-content'], 'cover.png', { type: 'image/png' });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ url: 'https://cdn.example.com/cover.png' })
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await uploadEditorImage(file);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('https://upload.example.com/image', expect.objectContaining({ method: 'POST' }));
    expect(result.provider).toBe('custom');
    expect(result.isPersistent).toBe(true);
    expect(result.url).toBe('https://cdn.example.com/cover.png');
    vi.unstubAllGlobals();
  });

  it('falls back to base64 when configured upload endpoint fails', async () => {
    localStorage.setItem('wx-ai-editor:image-hosting-config', JSON.stringify({
      provider: 'custom',
      imgbbApiKey: '',
      customEndpoint: 'https://upload.example.com/missing',
      customField: 'file'
    }));
    const file = new File(['image-content'], 'cover.png', { type: 'image/png' });
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 404 });
    const readAsDataURL = vi.spyOn(FileReader.prototype, 'readAsDataURL').mockImplementation(function readAsDataURL(this: FileReader) {
      Object.defineProperty(this, 'result', { value: 'data:image/png;base64,bW9jaw==' });
      this.onload?.(new ProgressEvent('load') as ProgressEvent<FileReader>);
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await uploadEditorImage(file);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.provider).toBe('local');
    expect(result.isPersistent).toBe(false);
    expect(result.url).toBe('data:image/png;base64,bW9jaw==');
    readAsDataURL.mockRestore();
    vi.unstubAllGlobals();
  });

  it('blocks copying local images when image hosting is not configured', async () => {
    await expect(ensureWechatImagesHosted('<p>正文</p><img src="data:image/png;base64,bW9jaw==" />')).rejects.toThrow('请先配置 ImgBB API Key 或自定义图床接口');
  });

  it('rejects non-image files', async () => {
    const file = new File(['text'], 'note.txt', { type: 'text/plain' });

    await expect(uploadEditorImage(file)).rejects.toThrow('请选择图片文件。');
  });
});
