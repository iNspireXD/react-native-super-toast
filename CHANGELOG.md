# Changelog

# [0.3.0](https://github.com/iNspireXD/react-native-super-toast/compare/v0.2.2...v0.3.0) (2026-12-22)


### Features

* add progress, presets, haptics, queues and toast lifecycle APIs ([#4](https://github.com/iNspireXD/react-native-super-toast/issues/4)) ([4c961ad](https://github.com/iNspireXD/react-native-super-toast/commit/4c961ad62bd779af4148b0f4b9a3391f034920c0))
* support AGP 9 and require RN 0.85+ ([#5](https://github.com/iNspireXD/react-native-super-toast/issues/5)) ([2c2c14d](https://github.com/iNspireXD/react-native-super-toast/commit/2c2c14d885f6dcebb4366ebc46445b345efebaf8))


### BREAKING CHANGES

* react-native peer dependency is now >=0.85.0 (was *).
Older versions and the legacy architecture are not supported.

* chore: sync yarn.lock with react-native peer range

## [0.2.2](https://github.com/iNspireXD/react-native-super-toast/compare/v0.2.1...v0.2.2) (2026-12-15)


### Features

* add accessibility support for VoiceOver and TalkBack in toast notifications ([#3](https://github.com/iNspireXD/react-native-super-toast/issues/3)) ([0962f85](https://github.com/iNspireXD/react-native-super-toast/commit/0962f859894c6b17bbfbad08f83232f01bf204b1))

## [0.2.1](https://github.com/iNspireXD/react-native-super-toast/compare/v0.2.0...v0.2.1) (2026-09-21)

# 0.2.0 (2026-09-21)


### Bug Fixes

* add entry animation tracking for toast dialogs to prevent z-order issues ([01a8033](https://github.com/iNspireXD/react-native-super-toast/commit/01a80336475759dcb087e113fd5d15c3b05d85f0))
* **ios:** remove duplicate native toast renderer ([065091c](https://github.com/iNspireXD/react-native-super-toast/commit/065091c3f793b39a1ba3924f8869476bfa043f59))
* **ios:** use same anim as android for ios for exiting anim on stacked toasts ([ad7d158](https://github.com/iNspireXD/react-native-super-toast/commit/ad7d1583e6ee06ce03632f43ce0b3ae936afec26))


### Features

* add background color handling for toast notifications based on type in example app ([0574b61](https://github.com/iNspireXD/react-native-super-toast/commit/0574b6143457f2e5d16d07ab93ac5bab87d27695))
* add customizable enter and exit animation durations for toasts ([c48c142](https://github.com/iNspireXD/react-native-super-toast/commit/c48c14204c6412eac3862d8fcbe4037a19a6a5ba))
* add customizable font families for toast titles and messages ([dd975d5](https://github.com/iNspireXD/react-native-super-toast/commit/dd975d5ea073eb220417c9f96a2cc433dfefa16f))
* add support for ios ([b334576](https://github.com/iNspireXD/react-native-super-toast/commit/b33457610e7cd6e8b8addec22e518e39fdfeba9b))
* add support for loading images from data URIs and drawable resources ([60dfc03](https://github.com/iNspireXD/react-native-super-toast/commit/60dfc03ab44967ebf0b2141484f9c2fcfb7af876))
* add support for stacked toasts with configurable limits and offsets ([022ad1b](https://github.com/iNspireXD/react-native-super-toast/commit/022ad1bebb19c8d1f46fa2f2ee3b89ebd43cf745))
* add toast update functionality for async tasks and enhance loading state representation ([ff3e4da](https://github.com/iNspireXD/react-native-super-toast/commit/ff3e4da216845a20db17d48b7c576cc40631f769))
* enhance slide animations for toast notifications on iOS and Android ([6e54e08](https://github.com/iNspireXD/react-native-super-toast/commit/6e54e08eb3a63628bacb8aa6a8fce9dea6fbbebc))
* enhance support for bottom-positioned stacked toasts and improve animation handling ([12376a8](https://github.com/iNspireXD/react-native-super-toast/commit/12376a8ef56d62e04fea6ed82833955c3e8f7d2b))
* enhance swipe and tap handling in NativeToastView ([ae8fe85](https://github.com/iNspireXD/react-native-super-toast/commit/ae8fe85f7e0251250fefc945eaab86db09cc26c0))
* enhance toast interactions, keyboard awareness, documentation, and CI configuration ([#1](https://github.com/iNspireXD/react-native-super-toast/issues/1)) ([3f6b11e](https://github.com/iNspireXD/react-native-super-toast/commit/3f6b11e59503f0cc874d6b190f1bb3548c9d3208))
* **example:** add gorhom bottom sheet test coverage ([3aeffd9](https://github.com/iNspireXD/react-native-super-toast/commit/3aeffd95bb17c2ff53420218c2867b1150d807fb))
