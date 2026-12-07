/** `Blob.text()` com alternativa para navegadores móveis sem esse método. */
export function readFileText(file: Blob): Promise<string> {
  if (typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () =>
      reject(reader.error ?? new Error('Falha de leitura'));
    reader.readAsText(file);
  });
}
