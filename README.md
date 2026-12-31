# Wobblemate

A live 3D creature that follows your mouse over the whole desktop. For Windows, macOS and Linux. The creatures come from [Wobblekin](https://wobblekin.hritikkumar.me).

**[Download the latest version](https://github.com/wobblekin/wobblemate/releases/latest)**

- **87 creatures:** 80 small ones, from a fluffy cat to an octopus, and seven large ones, from a dragon to a tiger.
- **They follow you:** a small creature walks, flies or swims after the pointer, strikes where you click, pounces, hugs, dances, and falls asleep when you leave it alone. It never blocks a click. A large one stays where you drag it, watches the pointer and does something when clicked.
- **Yours:** nine 3D styles, any colours, any size, as close to the mouse or as far from it as you like.
- **Feed it:** put food on the desktop and it runs there and eats it. Each one has favourites, and is hungry again some hours later.
- **It has a voice:** click it and it meows, barks, quacks or roars. Every creature has its own, worked out in code. Turn "Sound" down to keep it quiet.
- **Focus time:** choose 25, 50 or 90 minutes. A small helper for your browser covers YouTube Shorts, Instagram and Facebook Reels and TikTok meanwhile, and stops you after ten screens of a feed. Your creature gets cross if you try.
- **Always the latest:** it updates itself in the background.
- **Private:** it looks at where the pointer is and whether a button is down, on your computer only. The browser helper talks to the app on your computer and to nobody else, and never says which page you are on. The only thing it asks the internet is whether there is a new version.

## Install

- **Windows:** run the `-setup.exe`. Windows does not know its publisher yet: choose "More info", then "Run anyway".
- **macOS 11 or later:** open the `.dmg` and drag Wobblemate to Applications. It is not registered with Apple yet: after the first try to open it, allow it in System Settings, Privacy & Security.
- **Linux:** make the `.AppImage` executable and run it. Keep it in a folder that you can write to, or it cannot update itself.

On Linux with Wayland, apps are not told where the mouse is. On GNOME, press "Add the helper" in the app, then log out and in once. Hyprland works as it is. On other Wayland desktops the creature only sees the mouse over some windows. With X11 there is nothing to do.

## Browser helper

In the app, under "Focus time", press "Add it to your browser" and follow the steps. It works in Chrome, Edge, Brave and other browsers like them, not yet in Firefox or Safari. Without it, focus time is only a timer.

Videos you look for, messages and single posts stay open. When the app is closed, nothing is covered.

## Work on it

It is [Tauri 2](https://tauri.app): Rust for the desktop, TypeScript for the creatures.

    npm install
    npm run app       # the app, while you work on it
    npm test
    npm run bundle    # an installer for this system

- `src/mate.ts`: the creature's own small window, which is see-through and moves with it. `roam.ts` turns the desktop into what the creature's instinct needs.
- `src/home.ts`: the window where you choose.
- `src/voice.ts`: the voices. `meals.ts` is what each creature likes to eat, `food.ts` the window with the food in it.
- `browser/`: the browser helper. `rules.js` says what it covers. It asks `src-tauri/src/focus.rs`, which only answers this computer.
- `src-tauri/src/pointer.rs`: where the pointer is, for each system. `gnome.rs` and `gnome/` are the helper for GNOME.
- `src-tauri/src/update.rs`: how it updates.
- `vendor/wobblekin/`: the creatures, copied from the commit in `vendor/wobblekin.commit`. Change them in Wobblekin, then run `scripts/vendor.sh`, which also puts `vendor/desktop.patch` back.

## The website

`site/` is the landing page: one day in a meadow that is drawn live, with the same creatures as the app, from the same code. `src/world.ts` draws the land, the grass and the sky, `src/hours.ts` says what the light is like at every hour, and `src/herd.ts` where everyone sits. Without a graphics card it shows the pictures in `pictures/land`.

    npm run site:dev  # while you work on it
    npm run site      # builds site/dist, which any static host can serve

Its download links find the newest release by themselves.

## Release

Set the version in `package.json`, commit, and push a tag with the same version:

    git tag v0.2.0 && git push origin v0.2.0

GitHub builds every system and publishes them together. Installed apps check when they start and every four hours, and change over when their window is closed. Updates are signed with a private key, kept in the repository secret `TAURI_SIGNING_PRIVATE_KEY`. Without that same key no installed app accepts an update, so keep a copy of it somewhere safe.
