<div align="center">

# 🐍 TerraControl

**An ESP32 terrarium controller: four relays, timers, schedules in your own time zone, an OLED display and a web panel that runs in any browser.**

![ESP32](https://img.shields.io/badge/ESP32-Arduino-3b3b42?style=for-the-badge&logo=espressif&logoColor=white)
![WebSocket](https://img.shields.io/badge/WebSocket-realtime-3b3b42?style=for-the-badge)
![OLED](https://img.shields.io/badge/OLED-SSD1306%20128×64-3b3b42?style=for-the-badge)
![Languages](https://img.shields.io/badge/UI-EN%20·%20PL%20·%20RU%20·%20UA-3b3b42?style=for-the-badge)

**English** · [Polski](README.pl.md) · [Українська](README.uk.md) · [Русский](README.ru.md)

</div>

<br>

<p align="center"><img src="docs/preview.jpg" alt="TerraControl" width="900"></p>


## Features

**Control**
- 4 relays with one-tap switching, plus "Turn all on" and "Turn all off"
- Timers from 1 minute to 24 hours, with quick presets and a live countdown
- Daily schedules that follow the selected region's time zone, with automatic daylight saving and intervals that cross midnight
- Thermostat for any relay (heating or cooling with a lower and an upper limit), available when a DHT22 sensor is connected
- Choose how many relays you use, from 1 to 4
- Rename every relay and pick its icon from a built-in set (lamp, heating, misting, fan)

**Region and time**
- 25 regions to choose from (Poland, Ukraine, Germany, the UK, Russia, Türkiye, the USA, Japan and more), with the time zone rule stored on the controller
- 24-hour or 12-hour time format, applied to both the panel and the OLED display
- Time comes from NTP, so the clock, the schedules and the display always agree

**Web panel**
- Dark grey interface with framed panels, responsive on phones and desktops
- Interface languages: **English, Polish, Russian and Ukrainian**, switchable in the header and remembered between visits
- Header with connection status, the controller's IP, Wi‑Fi signal, uptime and a live clock for the selected region
- Event log: manual switching, timers finishing and schedules firing
- Automatic reconnection when the link drops
- State, names, log and charts are stored in the browser, so everything is back when you reopen the page

**Controller**
- 128×64 OLED: animated boot screen, the IP address shown large for 4 seconds after connecting, then the clock, Wi‑Fi and relay tiles with mode and remaining timer time
- Names, icons, modes, schedules, region, time format and the relay count live in the ESP32's flash memory and survive reboots
- Reachable as `terracontrol.local`
- Optional DHT22 temperature and humidity sensor

## How it works

```
┌────────────────┐   WebSocket :81   ┌──────────────────────────┐
│    Browser     │ ◄───────────────► │          ESP32           │
│ web/index.html │       JSON        │ relays · OLED · NTP · NVS│
└────────────────┘                   └──────────────────────────┘
```

The panel is a static website. All logic, including timers and schedules, runs on the ESP32, so the relays keep working while the page is closed.

## What you need

- An ESP32 board
- A 4-channel relay module (the firmware assumes active-low inputs by default)
- An SSD1306 128×64 I2C OLED display
- A 5 V power supply with enough current for the relay coils
- Optional: a DHT22 sensor

### Wiring

| Part | ESP32 pin |
|---|---|
| Relay 1 | GPIO 2 |
| Relay 2 | GPIO 4 |
| Relay 3 | GPIO 5 |
| Relay 4 | GPIO 18 |
| OLED SDA | GPIO 21 |
| OLED SCL | GPIO 22 |
| DHT22 data (optional) | GPIO 15 |

Power the OLED from 3.3 V. It is best to power the relay module from a separate 5 V supply and tie its GND to the ESP32 GND.

> **GPIO 2 is a boot-strapping pin**, so a relay on it may click briefly at startup. If that bothers you, move it to another free pin and edit the `RELAY_PINS` array.

## Installation

### 1. Arduino libraries

Install these through the Library Manager:

- **WebSockets** by Markus Sattler
- **ArduinoJson**, version 7
- **Adafruit SSD1306** and **Adafruit GFX**
- **DHT sensor library** and **Adafruit Unified Sensor**, only if you connect the sensor

### 2. Firmware

1. Open `firmware/TerraControl/TerraControl.ino` in the Arduino IDE.
2. Enter your network details:
   ```cpp
   const char* WIFI_SSID = "YOUR_WIFI_NAME";
   const char* WIFI_PASS = "YOUR_WIFI_PASSWORD";
   ```
3. If you wired a DHT22, enable it with `#define HAS_DHT 1`.
4. If your relay module switches on a high level, set `RELAY_ACTIVE_LOW` to `false`.
5. Select your ESP32 board and upload.

Once the board joins Wi‑Fi, its IP address appears on the screen for 4 seconds. The first boot uses Poland's time zone until you pick another region in the panel.

### 3. Web panel

The panel loads its language and region files with `fetch`, and browsers block that for pages opened straight from disk. Serve the `web` folder over HTTP instead:

- **Windows:** double-click `web/start.bat`
- **Any system:** run `python3 -m http.server 8080` inside the `web` folder, then open http://localhost:8080

Set the controller's address in `web/config.json`:

```json
{ "host": "192.168.1.100", "port": 81 }
```

Use the IP address shown on the ESP32's screen, or keep the default `terracontrol.local`. You can also change the address with the gear icon in the header; that choice is saved in the browser and overrides `config.json` until you press Reset. If the panel cannot connect, it automatically tries `terracontrol.local` and the last IP address the controller reported.

### 4. Region and time format

Open the settings with the gear icon and choose your region and the time format. The choice is sent to the ESP32 and kept in its memory, so the clock, the schedules and the OLED display follow it from then on.

## Relay modes

| Mode | What it does |
|---|---|
| Manual | The relay stays on or off until you switch it |
| Timer | Turns the relay on for a set time, then off again |
| Schedule | Turns the relay on at one time and off at another, every day |
| Thermostat | Keeps the temperature between two limits (needs the DHT22 sensor); the relay turns off if the sensor stops responding |

Switching a relay by hand cancels its schedule, timer and thermostat. You can also disable an automatic mode with the button on the card. The Thermostat tab only appears while a sensor is connected.

## WebSocket protocol

Everything is exchanged as JSON over `ws://<ip>:81/`.

**Commands from the panel**

| Command | Example |
|---|---|
| Request state | `{"cmd":"get"}` |
| Switch a relay | `{"cmd":"set","id":0,"on":true}` |
| All relays | `{"cmd":"all","on":false}` |
| Timer in minutes (0 cancels) | `{"cmd":"timer","id":1,"min":30}` |
| Schedule | `{"cmd":"sched","id":0,"from":"08:00","to":"20:00"}` |
| Thermostat (`type` is `heat` or `cool`) | `{"cmd":"thermo","id":1,"min":24,"max":28,"type":"heat"}` |
| Disable schedule or thermostat | `{"cmd":"mode","id":0,"mode":"manual"}` |
| Rename | `{"cmd":"name","id":2,"name":"Mist"}` |
| Change icon (0–3) | `{"cmd":"icon","id":2,"icon":2}` |
| Relay count (1–4) | `{"cmd":"count","n":3}` |
| Region | `{"cmd":"region","id":"europe_warsaw","tz":"CET-1CEST,M3.5.0,M10.5.0/3"}` |
| Time format | `{"cmd":"timefmt","h24":false}` |

Relay ids start at zero. The `tz` value is a POSIX time-zone rule.

**Messages from the controller**

- `{"type":"state", ...}` is sent every second and on every change: time, date, time zone, region, time format, IP, signal strength, uptime, sensor readings and the relay list with names, icons, modes, remaining timer time and schedules
- `{"type":"event","code":"...","id":0,"val":0}` is sent on manual switching, timers starting and finishing, schedules firing and settings changes; the panel builds its log from these

## Project structure

```
TerraControl/
├── firmware/
│   └── TerraControl/
│       └── TerraControl.ino
├── web/
│   ├── index.html
│   ├── start.bat
│   ├── config.json
│   ├── css/
│   │   └── styles.css
│   ├── js/
│   │   └── script.js
│   ├── lang/
│   │   ├── index.json
│   │   ├── en.json
│   │   ├── pl.json
│   │   ├── ru.json
│   │   └── uk.json
│   └── data/
│       └── regions.json
├── README.md
├── README.pl.md
├── README.uk.md
└── README.ru.md
```

## Adding a language

All interface text lives in JSON files in `web/lang/`, so no code changes are needed.

1. Copy `web/lang/en.json` to a new file such as `web/lang/de.json` and translate the values.
2. Add the language to `web/lang/index.json`:
   ```json
   { "code": "de", "label": "DE", "locale": "de-DE" }
   ```
3. Reload the page. The new language appears in the switch in the header.

For plural forms, provide the `channels_*` keys for every plural category your language uses (`one`, `few`, `many`, `other`).

## Adding a region

1. Add an entry to `web/data/regions.json` with a unique `id`, the POSIX rule in `tz` and the IANA name in `iana`:
   ```json
   { "id": "europe_madrid", "tz": "CET-1CEST,M3.5.0,M10.5.0/3", "iana": "Europe/Madrid" }
   ```
2. Add a `region_europe_madrid` name to every file in `web/lang/`.

## Security

The connection to the controller has no password. Use TerraControl on your home network only and never forward port 81 to the internet.

## Author

Created by [@wwxriyy](https://github.com/wwxriyy).

[![Telegram](https://img.shields.io/badge/Telegram-wwxriyy-3b3b42?style=flat-square&logo=telegram&logoColor=white)](https://t.me/wwxriyy)
[![Instagram](https://img.shields.io/badge/Instagram-wwxriyy-3b3b42?style=flat-square&logo=instagram&logoColor=white)](https://instagram.com/wwxriyy)
