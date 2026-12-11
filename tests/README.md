# Testing Instagram Seek Bar

The Firefox suite installs a temporary add-on with exactly the shipped
content script and a **test-only** loopback match instead of Instagram. The
fixture exercises real HTML5 seekable media, a clipped carousel, and dynamic
replacement. It does not authenticate to or reproduce Instagram's service.

Requirements: desktop Firefox, matching geckodriver on PATH, Node, Python,
Pillow, ffmpeg with libvpx-vp9, and zip.

```sh
npm install --no-save selenium-webdriver@4.39.0
python3 tests/make-fixture.py
node tests/firefox.cjs
```

Use `FIREFOX_BIN` to choose a non-default Firefox executable and
`GECKODRIVER` to choose a driver executable. `GECKO_URL` can point at an
existing local geckodriver. Demo screenshots are written to `tests/captures/`.

## Release checklist

- [ ] Test an ordinary video post and confirm its native controls still work.
- [ ] Try Reel feed navigation and a paused Reel; switch between videos.
- [ ] Test a carousel with at least two video slides; verify the hidden clip
      does not change when seeking the current one.
- [ ] Check modal playback, browser resize, wheel scroll and keyboard focus.
- [ ] Confirm the actual add-on does not take over DMs or Stories.
- [ ] Record Firefox build, date, sample URLs (public only), and results.
- [ ] Re-run fixture QA and web-ext lint for the exact package to be uploaded.
- [ ] Validate store listing, screenshots, license, privacy link and reviewer notes.
- [ ] Verify the public Mozilla listing is installable before announcing release.

## Recorded results

December 11, 2026: stock desktop Firefox 162.0 passed the local post click,
keyboard, Reel drag, carousel isolation, dynamic video replacement, Direct
exclusion, and off-origin tests. Firefox Add-ons lint returned zero errors,
warnings, and notices. Instagram's signed-out Reels route links to sign-in;
live authenticated Instagram QA is still pending. Demo captures are local
test media, not screenshots of Instagram.
