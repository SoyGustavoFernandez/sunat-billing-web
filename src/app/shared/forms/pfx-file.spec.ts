import { MAX_PFX_BYTES, PfxFileError, readPfxAsBase64 } from './pfx-file';

function file(name: string, bytes: Uint8Array<ArrayBuffer>): File {
  return new File([bytes], name);
}

describe('readPfxAsBase64', () => {
  it('readPfxAsBase64_BinaryContent_KeepsEveryByte', async () => {
    const bytes = new Uint8Array([0, 1, 2, 127, 128, 254, 255]);

    const base64 = await readPfxAsBase64(file('company.PFX', bytes));

    const decoded = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));

    expect(decoded).toEqual(bytes);
  });

  it('readPfxAsBase64_LargestAllowedFile_FitsInTheRequestLimit', async () => {
    const base64 = await readPfxAsBase64(file('company.p12', new Uint8Array(MAX_PFX_BYTES)));

    expect(base64.length).toBeLessThan(128 * 1024);
  });

  it.each([
    ['company.pem', 10, '.pfx o .p12'],
    ['company.pfx', 0, 'vacío'],
    ['company.pfx', MAX_PFX_BYTES + 1, '64 KB'],
  ])('readPfxAsBase64_UnusableFile_Rejects %s %i', async (name, size, message) => {
    const result = readPfxAsBase64(file(name, new Uint8Array(size)));

    await expect(result).rejects.toThrow(PfxFileError);
    await expect(readPfxAsBase64(file(name, new Uint8Array(size)))).rejects.toThrow(message);
  });
});
