import {
  setPendingImage,
  setPendingImages,
  takePendingImage,
  takePendingImages,
} from "../../lib/image";

describe("pending image handoff", () => {
  test("filters empty image payloads and consumes the queue once", () => {
    setPendingImages([
      { base64: "abc", mimeType: "image/png" },
      { base64: "", mimeType: "image/jpeg" },
    ]);

    expect(takePendingImages()).toEqual([
      { base64: "abc", mimeType: "image/png" },
    ]);
    expect(takePendingImages()).toEqual([]);
  });

  test("wraps a single image with the default MIME type", () => {
    setPendingImage("encoded-image");

    expect(takePendingImage()).toEqual({
      base64: "encoded-image",
      mimeType: "image/jpeg",
    });
  });

  test("returns an empty JPEG placeholder when no image is pending", () => {
    takePendingImages();

    expect(takePendingImage()).toEqual({
      base64: "",
      mimeType: "image/jpeg",
    });
  });
});
