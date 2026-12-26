/** Vercel refuses request bodies over 4.5 MB, so leave room for the form around the file. */
const MAX_UPLOAD = 4 * 1024 * 1024;
const MAX_SIDE = 2600;

/** Phone photos are often larger than the host accepts. Text stays readable at this size. */
export async function shrinkForUpload(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) {
    if (file.size > MAX_UPLOAD) throw new Error("That PDF is over 4 MB. Send a smaller one, or a photo of the page.");
    return file;
  }
  if (file.size <= 1024 * 1024) return file;

  const unreadable = new Error("That photo couldn't be opened. Try a JPG or PNG.");
  // Applies the photo's rotation, which would otherwise be lost with its metadata.
  const image = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => { throw unreadable; });
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw unreadable;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();

  for (const quality of [0.88, 0.7, 0.5]) {
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
    if (blob && blob.size <= MAX_UPLOAD) return new File([blob], "page.jpg", { type: "image/jpeg" });
  }
  throw unreadable;
}
