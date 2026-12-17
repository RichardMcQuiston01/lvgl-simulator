/** One decoded frame of an animated image. */
export interface GifFrame {
  /** The frame's pixels. */
  readonly image: CanvasImageSource;
  /** How long the frame is shown, in ms. */
  readonly durationMs: number;
}

/** The result of decoding an animated GIF. */
export interface GifDecoded {
  readonly frames: readonly GifFrame[];
  /** Number of passes over the frames; `Infinity` loops forever. */
  readonly passes: number;
}

/** Turns the bytes of a GIF into frames. Inject one to use another decoder. */
export type GifDecode = (data: ArrayBuffer) => Promise<GifDecoded>;

/** True where the browser's WebCodecs `ImageDecoder` can decode GIFs. */
export function isImageDecoderAvailable(): boolean {
  return typeof ImageDecoder !== 'undefined';
}

/**
 * Decodes every frame with WebCodecs `ImageDecoder`, copying each into an
 * `ImageBitmap` so the decoder's `VideoFrame`s can be closed straight away.
 * Throws a descriptive error where `ImageDecoder` is missing or the bytes
 * are not a decodable GIF.
 */
export const decodeGifWithImageDecoder: GifDecode = async (data) => {
  if (!isImageDecoderAvailable()) {
    throw new Error(
      'This browser has no WebCodecs ImageDecoder, so the GIF cannot be decoded. Pass a custom `decode` function or pre-decoded `frames`.',
    );
  }
  const decoder = new ImageDecoder({ data, type: 'image/gif' });
  try {
    await decoder.tracks.ready;
    const track = decoder.tracks.selectedTrack;
    if (!track || track.frameCount < 1) {
      throw new Error('The GIF data contains no frames.');
    }
    const frames: GifFrame[] = [];
    for (let frameIndex = 0; frameIndex < track.frameCount; frameIndex += 1) {
      const { image } = await decoder.decode({ frameIndex });
      try {
        const bitmap = await createImageBitmap(image);
        // VideoFrame.duration is in microseconds and null when unknown.
        frames.push({ image: bitmap, durationMs: (image.duration ?? 0) / 1000 });
      } finally {
        image.close();
      }
    }
    return { frames, passes: track.repetitionCount + 1 };
  } finally {
    decoder.close();
  }
};
