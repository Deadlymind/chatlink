import jsQR from "jsqr";

/** Reads the text of a QR code out of a picture or a photo. Null when none can be found in it. */
export async function readPicture(file: Blob): Promise<string | null> {
  const picture = await createImageBitmap(file);
  try {
    // A photo from a phone is far larger than needed. Small codes in it need the detail, large ones are found faster without.
    for (const longest of [900, 1600, 2600]) {
      const scale = Math.min(1, longest / Math.max(picture.width, picture.height));
      const [width, height] = [Math.max(1, Math.round(picture.width * scale)), Math.max(1, Math.round(picture.height * scale))];
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const pen = canvas.getContext("2d", { willReadFrequently: true });
      if (!pen) return null;
      // Codes with a see-through ground would otherwise stand on black.
      pen.fillStyle = "#fff";
      pen.fillRect(0, 0, width, height);
      pen.drawImage(picture, 0, 0, width, height);
      const found = jsQR(pen.getImageData(0, 0, width, height).data, width, height, { inversionAttempts: "attemptBoth" });
      if (found) return textOf(found.binaryData) ?? found.data;
      if (scale === 1) return null;
    }
    return null;
  } finally {
    picture.close();
  }
}

function textOf(bytes: readonly number[]): string | null {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(bytes));
  } catch {
    return null;
  }
}
