export const IMAGE_BUCKET = "post-images";
export const MAX_IMAGES = 5;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_SIZE_ERROR = "Each photo must be 5MB or smaller after compression.";
const TYPES = ["image/jpeg", "image/png", "image/webp"];

// Source files may exceed 5MB; the encoded upload must not. Decode one at a time.
export async function optimizePostImage(file: File): Promise<File> {
  if (!TYPES.includes(file.type)) throw new Error("Only JPG, PNG and WebP images are supported.");
  if (file.size > 30 * 1024 * 1024) throw new Error("Choose an original photo of 30MB or less.");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("Could not read this photo. Check that it is a JPG, PNG or WebP file.");
  });
  try {
    if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > 60_000_000) {
      throw new Error("Choose a photo of 60 megapixels or less.");
    }
    const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser cannot process photos.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.85, 0.7, 0.55]) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
      if (!blob) throw new Error("Could not compress this photo. Try another photo.");
      if (blob.size <= MAX_IMAGE_BYTES) {
        const extension = blob.type === "image/webp" ? "webp" : "png";
        return new File([blob], `${crypto.randomUUID()}.${extension}`, { type: blob.type });
      }
    }
    throw new Error(IMAGE_SIZE_ERROR);
  } finally {
    bitmap.close();
  }
}
