const WHITE_THRESHOLD = 220;
const WHITE_TOLERANCE = 12;

export function removeWhiteBackground(imageData, width, height) {
  const { data } = imageData;
  const pixelCount = width * height;
  const background = new Uint8Array(pixelCount);
  const transparent = new Uint8Array(pixelCount);
  const queue = new Int32Array(pixelCount);

  for (let i = 0; i < pixelCount; i += 1) {
    const offset = i * 4;
    const maximum = Math.max(data[offset], data[offset + 1], data[offset + 2]);
    const minimum = Math.min(data[offset], data[offset + 1], data[offset + 2]);
    background[i] = minimum >= WHITE_THRESHOLD && maximum - minimum <= WHITE_TOLERANCE ? 1 : 0;
  }

  let head = 0;
  let tail = 0;
  const addBackgroundPixel = (index) => {
    if (background[index] && !transparent[index]) {
      transparent[index] = 1;
      queue[tail] = index;
      tail += 1;
    }
  };

  for (let x = 0; x < width; x += 1) {
    addBackgroundPixel(x);
    addBackgroundPixel((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y += 1) {
    addBackgroundPixel(y * width);
    addBackgroundPixel(y * width + width - 1);
  }

  while (head < tail) {
    const index = queue[head];
    head += 1;
    const x = index % width;
    const y = (index - x) / width;

    if (x > 0) addBackgroundPixel(index - 1);
    if (x + 1 < width) addBackgroundPixel(index + 1);
    if (y > 0) addBackgroundPixel(index - width);
    if (y + 1 < height) addBackgroundPixel(index + width);
  }

  for (let i = 0; i < pixelCount; i += 1) {
    const offset = i * 4;
    if (transparent[i]) {
      data[offset + 3] = 0;
    } else {
      data[offset] = 255;
      data[offset + 1] = 255;
      data[offset + 2] = 255;
    }
  }

  return imageData;
}
