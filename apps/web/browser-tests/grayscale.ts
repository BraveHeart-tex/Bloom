import type { Page } from "@playwright/test";

interface StateScreenshot {
  readonly name: string;
  readonly png: string;
  readonly box: Readonly<Record<"x" | "y" | "width" | "height", number>>;
}

export function findLookalikes(
  page: Page,
  screenshots: readonly StateScreenshot[],
) {
  return page.evaluate(async (shots) => {
    const visibleStep = 0.1;
    const visibleShare = 0.02;

    const linear = (channel = 0) => {
      const value = channel / 255;
      return value <= 0.04045
        ? value / 12.92
        : ((value + 0.055) / 1.055) ** 2.4;
    };
    const grayOf = (luminance: number) =>
      luminance <= 0.0031308
        ? luminance * 12.92
        : 1.055 * luminance ** (1 / 2.4) - 0.055;
    const readGrays = async ({ png, box }: StateScreenshot) => {
      const bytes = Uint8Array.from(atob(png), (byte) => byte.charCodeAt(0));
      const bitmap = await createImageBitmap(
        new Blob([bytes], { type: "image/png" }),
      );
      const devicePixels = (length: number) =>
        Math.round(length * devicePixelRatio);
      const pastWholePixel = (position: number) =>
        devicePixels(position - Math.floor(position + 0.001));
      const width = devicePixels(box.width);
      const height = devicePixels(box.height);
      const canvas = new OffscreenCanvas(width, height);
      const drawing = canvas.getContext("2d");
      if (!drawing) throw new Error("No 2D canvas to compare states on");
      drawing.drawImage(bitmap, -pastWholePixel(box.x), -pastWholePixel(box.y));
      const { data } = drawing.getImageData(0, 0, width, height);
      const grays = Array.from({ length: width * height }, (_, pixel) =>
        grayOf(
          0.2126 * linear(data[pixel * 4]) +
            0.7152 * linear(data[pixel * 4 + 1]) +
            0.0722 * linear(data[pixel * 4 + 2]),
        ),
      );
      return { width, height, grays };
    };
    type Image = Awaited<ReturnType<typeof readGrays>>;
    const looksSame = (one: Image, other: Image) => {
      const width = Math.max(one.width, other.width);
      const height = Math.max(one.height, other.height);
      const grayAt = (image: Image, x: number, y: number) =>
        x < image.width ? image.grays[y * image.width + x] : undefined;
      let different = 0;
      for (let y = 0; y < height; y += 1)
        for (let x = 0; x < width; x += 1) {
          const gray = grayAt(one, x, y);
          const otherGray = grayAt(other, x, y);
          if (
            gray === undefined ||
            otherGray === undefined ||
            Math.abs(gray - otherGray) > visibleStep
          )
            different += 1;
        }
      return different / (width * height) < visibleShare;
    };

    const images: (Image & { name: string })[] = [];
    for (const shot of shots)
      images.push({ name: shot.name, ...(await readGrays(shot)) });
    return images.flatMap((one, index) =>
      images
        .slice(index + 1)
        .filter((other) => looksSame(one, other))
        .map((other) => `${one.name} and ${other.name} look the same`),
    );
  }, screenshots);
}
