// The API accepts PFX files of 64 KB, which stay well inside its 128 KB request limit once encoded
export const MAX_PFX_BYTES = 64 * 1024;

export class PfxFileError extends Error {}

function read(file: Blob): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(new Uint8Array(reader.result as ArrayBuffer));
    };
    reader.onerror = () => {
      reject(new PfxFileError('No pude leer el archivo.'));
    };
    reader.readAsArrayBuffer(file);
  });
}

/** Base64 of a .pfx or .p12 file, everything happens in memory. */
export async function readPfxAsBase64(file: File): Promise<string> {
  if (!/\.(pfx|p12)$/i.test(file.name)) {
    throw new PfxFileError('Elige un archivo .pfx o .p12.');
  }

  if (file.size === 0) {
    throw new PfxFileError('El archivo está vacío.');
  }

  if (file.size > MAX_PFX_BYTES) {
    throw new PfxFileError('El certificado supera el máximo de 64 KB.');
  }

  const bytes = await read(file);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary);
}
