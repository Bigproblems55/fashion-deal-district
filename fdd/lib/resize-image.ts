const outputTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

function extensionFor(type: string) {
  if (type === 'image/jpeg') return 'jpg';
  if (type === 'image/webp') return 'webp';
  return 'png';
}

export async function resizeImageFile(file: File, width: number, height: number) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new Error('Enter a valid width and height before uploading');
  }

  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');

  if (!context) {
    bitmap.close();
    throw new Error('Your browser could not resize this image');
  }

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const outputType = outputTypes.has(file.type) ? file.type : 'image/png';
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => result ? resolve(result) : reject(new Error('The resized image could not be created')),
      outputType,
      outputType === 'image/jpeg' || outputType === 'image/webp' ? 0.92 : undefined
    );
  });
  const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';

  return new File([blob], `${baseName}-${width}x${height}.${extensionFor(outputType)}`, {
    type: outputType,
    lastModified: Date.now(),
  });
}

export async function resizeImageFiles(files: File[], width: number, height: number) {
  return Promise.all(files.map((file) => resizeImageFile(file, width, height)));
}
