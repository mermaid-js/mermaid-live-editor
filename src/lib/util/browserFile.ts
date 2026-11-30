/** Opens the browser's file picker and invokes `onSelect` when a file is chosen. */
export const pickFile = (accept: string, onSelect: (file: File) => void | Promise<void>): void => {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = accept;
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    if (file) {
      void onSelect(file);
    }
  });
  input.click();
};

/** Triggers a browser download for a data or object URL. */
export const triggerDownload = (filename: string, href: string): void => {
  const a = document.createElement('a');
  a.download = filename;
  a.href = href;
  a.click();
};

/** Triggers a browser download for a Blob and revokes its object URL after dispatch. */
export const downloadBlob = (filename: string, blob: Blob): void => {
  const url = URL.createObjectURL(blob);
  triggerDownload(filename, url);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
