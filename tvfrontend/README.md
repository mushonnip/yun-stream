# Anichin webOS TV Frontend

Vite + React 18 TV UI for Yun Stream backend. App targets LG webOS TV Simulator and TV sideloading.

## Prerequisites

- Node.js + npm
- Yun Stream backend running on same LAN
- webOS CLI. `npm install` provides a local CLI for npm scripts; global install is useful for direct terminal use:

```bash
npm install -g @webos-tools/cli
ares -V
```

## Configure API

```bash
cp .env.example .env
```

Set backend URL:

```env
VITE_API_URL=http://192.168.1.100:3000
VITE_PROVIDER_ID=anichin
```

For local browser testing, use `http://localhost:3000`. For TV or Simulator, use host machine LAN IP.

## Develop

```bash
npm install
npm run dev
```

Open Vite URL in browser. Use arrow keys, Enter, Esc/Backspace behavior equivalent through keyboard key codes.

## Build

```bash
npm run build
```

Vite uses `base: "./"` and copies `public/appinfo.json` plus `public/icon.png` into `dist/`, so `dist/` is launchable by webOS Simulator.

## Run on webOS TV 25 Simulator

This repo already contains `../webOS_TV_25_Simulator_1.4.4.AppImage`. Install webOS CLI first, then run:

```bash
npm run simulator
```

Equivalent command:

```bash
npm run build
ares-launch -s 25 -sp ../webOS_TV_25_Simulator_1.4.4.AppImage dist
```

webOS Simulator does not require IPK packaging. It launches an app directory where `appinfo.json` exists.

## Package IPK

```bash
npm run package
```

Output:

```text
ipk/com.local.anichin_1.0.0_all.ipk
```

## Sideload on LG TV

1. Install Developer Mode app on TV.
2. Sign in and enable Developer Mode.
3. Put TV and dev machine on same network.
4. Add TV target:

```bash
ares-setup-device
```

Use profile `tv`, device name `tv`, host as TV IP, port `9922`, user `prisoner`.

5. Get TV key:

```bash
ares-novacom --device tv --getkey
```

6. Install and launch:

```bash
npm run package
npm run install-tv
npm run launch-tv
```

## Controls

- Arrow keys / D-pad: move focus
- Enter / OK: select
- Back / Esc: previous screen
- Yellow key: Search from catalog
- Player progress Left/Right: seek 10 seconds
- Player progress Enter / OK: play or pause
- Player Play/Pause media keys: playback
- Player Green key: open/close source selector
- Player Back: close source selector first, then previous screen
