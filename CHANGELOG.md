# Changelog

## [1.0.4](https://github.com/Hushscript/hushscript-cli/compare/v1.0.3...v1.0.4) (2026-12-01)


### Bug Fixes

* **deps:** replace commander with node:util parseArgs ([4559a37](https://github.com/Hushscript/hushscript-cli/commit/4559a3732e46cce75fa15dd0bf677045cd895571))
* install typos from a hash-pinned requirements file ([eb90009](https://github.com/Hushscript/hushscript-cli/commit/eb90009e9154f753be991d18c7a581e400a0c987))
* match commander for help width, -h clusters and early --version ([28468e9](https://github.com/Hushscript/hushscript-cli/commit/28468e94807f9b09e0acc01cd0625f360bd03d74))
* use private temp dirs in e2e and read tested files through one handle ([16c9ee7](https://github.com/Hushscript/hushscript-cli/commit/16c9ee7463e6c7985f72a87655957a2f63867a12))

## [1.0.3](https://github.com/Hushscript/hushscript-cli/compare/v1.0.2...v1.0.3) (2026-11-27)

### Features

* job output carries the new `vet_mode` and `keep_disfluencies` option keys (covered by the options fixture; no code change).

### Bug Fixes

* depends on `@hushscript/sdk` 1.2.0: `--translate` no longer turns speaker detection on, and more than 15 distinct targets is refused before any upload.
* the conformance suite is pinned to the `v1.1.0` tag.

### Documentation

* README links point at the live pricing page and the SDK section of the developers page; the old `/pricing` and `/sdks` URLs redirect there.

## [1.0.2](https://github.com/Hushscript/hushscript-cli/compare/v1.0.1...v1.0.2) (2026-10-31)


### Bug Fixes

* **deps:** update dependencies to latest ([1ace62a](https://github.com/Hushscript/hushscript-cli/commit/1ace62ab54b04230fc5d4327bbb3b3b4a3db69eb))

## [1.0.1](https://github.com/Hushscript/hushscript-cli/compare/v1.0.0...v1.0.1) (2026-10-13)


### Miscellaneous Chores

* release 1.0.1 ([ac3997c](https://github.com/Hushscript/hushscript-cli/commit/ac3997c29a4581dde189a7dd265cc9bc7226d828))

## 1.0.0 (2026-10-13)


### Features

* initial release ([8e79e83](https://github.com/Hushscript/hushscript-cli/commit/8e79e83391af1757687fc5247711b666d042b6a6))
