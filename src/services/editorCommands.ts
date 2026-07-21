const insertHtmlEventName = 'wx-editor:insert-html';

export function requestEditorHtmlInsert(html: string): void {
  window.dispatchEvent(new CustomEvent<string>(insertHtmlEventName, { detail: html }));
}

export function onEditorHtmlInsert(handler: (html: string) => void): () => void {
  const listener = (event: Event): void => {
    handler((event as CustomEvent<string>).detail);
  };
  window.addEventListener(insertHtmlEventName, listener);
  return () => window.removeEventListener(insertHtmlEventName, listener);
}
