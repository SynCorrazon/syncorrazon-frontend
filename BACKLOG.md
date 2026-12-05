# Product Backlog

## P2 — Mobile viewing experience

### Preserve the video aspect ratio in portrait fullscreen

When immersive playback is opened on a phone held vertically, keep the video at its native aspect ratio instead of stretching or cropping it to fill the portrait viewport. Scale it to the available width and center it with letterboxing where needed. In landscape orientation, use the available viewport while preserving the same aspect ratio.

**Acceptance criteria**

- Portrait fullscreen never stretches or crops the video to fill the full screen height.
- The video remains centered and uses the largest size that fits without changing its aspect ratio.
- Fullscreen playback remains usable in both portrait and landscape orientations.

### Add a floating chat overlay for mobile rooms

Show recent room messages as subtle, temporary overlays on top of the video, similar to comments during a live stream. Keep the overlay unobtrusive and provide access to the full chat for reading and replying.

**Acceptance criteria**

- Recent messages appear over the video with enough contrast to read while keeping most of the video visible.
- Messages fade or expire after a short interval, with a user control to hide the overlay.
- Users can still open the full chat and send messages.
- Motion respects the device’s reduced-motion preference.

