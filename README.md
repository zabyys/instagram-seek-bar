# Instagram Seek Bar

A minimalist video progress bar for Instagram Reels, posts, and carousels in
desktop Firefox. Use the transparent video scrubber to skip forward, rewind,
or jump to a specific moment without adding play or volume controls.

**Release status:** Firefox demo tests passed. Live Instagram testing and the
Mozilla Add-ons release are still pending.

- Click or drag the line to jump within the visible video.
- Hover or focus the line to show playback time.
- With the slider focused, use arrow keys to move five seconds, Shift + arrow
  keys for one second, or Home and End to jump to the available start or end.
- No ads, tracking, background service, settings storage, or network requests
  from the extension. Site access is limited to www.instagram.com. See the
  [privacy policy](PRIVACY.md).

Instagram Seek Bar is independent and is not affiliated with Instagram or Meta.
Instagram may change its player. Stories, Direct and live streaming are not
supported. The bars only appear for seekable videos whose lower edge is visible.

![Instagram Seek Bar running in Firefox on original demo media](store/screenshots/01-post-hover.webp)

## Development

There is no transpilation, bundling, or runtime dependency. For a temporary
desktop Firefox installation, open `about:debugging`, select **This Firefox**
and **Load Temporary Add-on**, then choose `extension/manifest.json`. Turn off
older Instagram seeking userscripts or add-ons to avoid duplicate controls.

Run `python3 tools/package.py` to create the reproducible unsigned ZIP.
Validate it with `npx web-ext lint --source-dir extension`. This ZIP is not
a signed Firefox release. See [testing](tests/README.md) for coverage and the
release gate.

## Support

After the repository is published, use GitHub Issues for reproducible bugs.
Include your browser version, whether it was a post, Reel or carousel, and
what you expected. Do not include credentials, personal screenshots, or
private post links.

Instagram Seek Bar is free. There is no donation prompt in the extension. A voluntary
support link can be added here once the maintainer's destination is verified.

## License

[MIT](LICENSE).
