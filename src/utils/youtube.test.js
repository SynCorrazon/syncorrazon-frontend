import {
  exitFullscreenElement,
  extractYouTubeVideoId,
  isFullscreenElement,
  requestFullscreenElement,
} from "./youtube";

describe("extractYouTubeVideoId", () => {
  it.each([
    ["https://www.youtube.com/watch?v=abcdefghijk&t=20", "abcdefghijk"],
    ["https://youtu.be/abcdefghijk?feature=shared", "abcdefghijk"],
    ["https://youtube.com/embed/abcdefghijk", "abcdefghijk"],
    ["https://youtube.com/shorts/abcdefghijk", "abcdefghijk"],
    ["https://youtube.com/live/abcdefghijk", "abcdefghijk"],
  ])("extracts the ID from %s", (url, expectedId) => {
    expect(extractYouTubeVideoId(url)).toBe(expectedId);
  });

  it.each([
    "https://youtube.com.evil.example/watch?v=abcdefghijk",
    "https://example.com/watch?v=abcdefghijk",
    "javascript:alert(1)",
    "not a URL",
    "https://youtube.com/watch?v=too-short",
  ])("rejects unsupported URL %s", (url) => {
    expect(extractYouTubeVideoId(url)).toBeNull();
  });
});

describe("fullscreen compatibility helpers", () => {
  afterEach(() => {
    delete document.fullscreenElement;
    delete document.webkitFullscreenElement;
    delete document.exitFullscreen;
    delete document.webkitExitFullscreen;
  });

  it("detects standard and WebKit fullscreen elements", () => {
    const element = document.createElement("div");
    document.fullscreenElement = element;
    expect(isFullscreenElement(element)).toBe(true);

    document.fullscreenElement = null;
    document.webkitFullscreenElement = element;
    expect(isFullscreenElement(element)).toBe(true);
  });

  it("uses WebKit requestFullscreen when the standard API is unavailable", async () => {
    const element = document.createElement("div");
    const webkitRequestFullscreen = jest.fn().mockResolvedValue(undefined);
    element.webkitRequestFullscreen = webkitRequestFullscreen;

    await requestFullscreenElement(element);

    expect(webkitRequestFullscreen).toHaveBeenCalledTimes(1);
  });

  it("uses WebKit exitFullscreen when the standard API is unavailable", async () => {
    const webkitExitFullscreen = jest.fn().mockResolvedValue(undefined);
    document.webkitExitFullscreen = webkitExitFullscreen;

    await exitFullscreenElement();

    expect(webkitExitFullscreen).toHaveBeenCalledTimes(1);
  });
});
