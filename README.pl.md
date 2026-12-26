<div align="center">

# 🐍 TerraControl

**Sterownik terrarium na ESP32: cztery przekaźniki, timery, harmonogramy w Twojej strefie czasowej, wyświetlacz OLED i panel WWW działający w każdej przeglądarce.**

![ESP32](https://img.shields.io/badge/ESP32-Arduino-3b3b42?style=for-the-badge&logo=espressif&logoColor=white)
![WebSocket](https://img.shields.io/badge/WebSocket-realtime-3b3b42?style=for-the-badge)
![OLED](https://img.shields.io/badge/OLED-SSD1306%20128×64-3b3b42?style=for-the-badge)
![Languages](https://img.shields.io/badge/UI-EN%20·%20PL%20·%20RU%20·%20UA-3b3b42?style=for-the-badge)

[English](README.md) · **Polski** · [Українська](README.uk.md) · [Русский](README.ru.md)

</div>

<br>

<p align="center"><img src="docs/preview.jpg" alt="TerraControl" width="900"></p>

## Możliwości

**Sterowanie**
- 4 przekaźniki przełączane jednym dotknięciem oraz przyciski „Włącz wszystko” i „Wyłącz wszystko”
- Timery od 1 minuty do 24 godzin, z szybkimi ustawieniami i odliczaniem na żywo
- Harmonogramy dzienne według strefy czasowej wybranego regionu, z automatyczną zmianą czasu i przedziałami przechodzącymi przez północ
- Termostat dla dowolnego przekaźnika (ogrzewanie lub chłodzenie z dolnym i górnym progiem), dostępny po podłączeniu czujnika DHT22
- Wybór liczby używanych przekaźników: od 1 do 4
- Zmiana nazwy każdego przekaźnika i wybór ikony z wbudowanego zestawu (lampa, ogrzewanie, zraszanie, wentylator)

**Region i czas**
- 25 regionów do wyboru (Polska, Ukraina, Niemcy, Wielka Brytania, Rosja, Turcja, USA, Japonia i inne), a reguła strefy czasowej jest zapisana w sterowniku
- Format czasu 24-godzinny lub 12-godzinny, stosowany w panelu i na wyświetlaczu OLED
- Czas pochodzi z serwera NTP, więc zegar, harmonogramy i wyświetlacz zawsze się zgadzają

**Panel WWW**
- Ciemny szary interfejs z ramkami, dopasowany do telefonów i komputerów
- Języki interfejsu: **angielski, polski, rosyjski i ukraiński**, przełączane w nagłówku i zapamiętywane
- Nagłówek ze stanem połączenia, adresem IP sterownika, siłą sygnału Wi‑Fi, czasem pracy i zegarem wybranego regionu
- Dziennik zdarzeń: ręczne przełączenia, zakończone timery i uruchomione harmonogramy
- Automatyczne ponowne łączenie po utracie połączenia
- Stan, nazwy, dziennik i wykresy zapisują się w przeglądarce, więc po ponownym otwarciu strony wszystko wraca

**Sterownik**
- OLED 128×64: animowany ekran startowy, duży adres IP przez 4 sekundy po połączeniu, potem zegar, Wi‑Fi i kafelki przekaźników z trybem i pozostałym czasem timera
- Nazwy, ikony, tryby, harmonogramy, region, format czasu i liczba przekaźników są zapisane w pamięci flash ESP32 i przetrwają restart
- Dostępny pod nazwą `terracontrol.local`
- Opcjonalny czujnik temperatury i wilgotności DHT22

## Jak to działa

```
┌────────────────┐   WebSocket :81   ┌──────────────────────────┐
│  Przeglądarka  │ ◄───────────────► │          ESP32           │
│ web/index.html │       JSON        │ relays · OLED · NTP · NVS│
└────────────────┘                   └──────────────────────────┘
```

Panel jest statyczną stroną. Cała logika, w tym timery i harmonogramy, działa na ESP32, więc przekaźniki pracują także przy zamkniętej stronie.

## Czego potrzebujesz

- Płytka ESP32
- 4-kanałowy moduł przekaźników (firmware domyślnie zakłada sterowanie niskim poziomem)
- Wyświetlacz OLED SSD1306 128×64 na I2C
- Zasilacz 5 V z zapasem prądu dla cewek przekaźników
- Opcjonalnie: czujnik DHT22

### Podłączenie

| Element | Pin ESP32 |
|---|---|
| Przekaźnik 1 | GPIO 2 |
| Przekaźnik 2 | GPIO 4 |
| Przekaźnik 3 | GPIO 5 |
| Przekaźnik 4 | GPIO 18 |
| OLED SDA | GPIO 21 |
| OLED SCL | GPIO 22 |
| DHT22, dane (opcjonalnie) | GPIO 15 |

OLED zasilaj z 3,3 V. Moduł przekaźników najlepiej zasilić z osobnego źródła 5 V, a jego GND połączyć z GND ESP32.

> **GPIO 2 wpływa na uruchamianie ESP32**, więc przekaźnik na tym pinie może na chwilę kliknąć przy starcie. Jeśli to przeszkadza, przenieś go na inny wolny pin i zmień tablicę `RELAY_PINS`.

## Instalacja

### 1. Biblioteki Arduino

Zainstaluj w Menedżerze bibliotek:

- **WebSockets** (Markus Sattler)
- **ArduinoJson** w wersji 7
- **Adafruit SSD1306** i **Adafruit GFX**
- **DHT sensor library** i **Adafruit Unified Sensor**, tylko jeśli podłączasz czujnik

### 2. Firmware

1. Otwórz `firmware/TerraControl/TerraControl.ino` w Arduino IDE.
2. Wpisz dane swojej sieci:
   ```cpp
   const char* WIFI_SSID = "YOUR_WIFI_NAME";
   const char* WIFI_PASS = "YOUR_WIFI_PASSWORD";
   ```
3. Jeśli podłączyłeś DHT22, włącz go przez `#define HAS_DHT 1`.
4. Jeśli Twój moduł przekaźników włącza się wysokim poziomem, ustaw `RELAY_ACTIVE_LOW` na `false`.
5. Wybierz płytkę ESP32 i wgraj program.

Gdy płytka połączy się z Wi‑Fi, jej adres IP pojawi się na ekranie na 4 sekundy. Przy pierwszym uruchomieniu używana jest strefa czasowa Polski, dopóki nie wybierzesz innego regionu w panelu.

### 3. Panel WWW

Panel wczytuje pliki języków i regionów przez `fetch`, a przeglądarki blokują to dla stron otwartych bezpośrednio z dysku. Uruchom więc folder `web` przez HTTP:

- **Windows:** kliknij dwukrotnie `web/start.bat`
- **Dowolny system:** w folderze `web` uruchom `python3 -m http.server 8080` i otwórz http://localhost:8080

Ustaw adres sterownika w `web/config.json`:

```json
{ "host": "192.168.1.100", "port": 81 }
```

Wpisz adres IP widoczny na ekranie ESP32 albo zostaw domyślne `terracontrol.local`. Adres można też zmienić ikoną zębatki w nagłówku; ten wybór zapisuje się w przeglądarce i nadpisuje `config.json`, dopóki nie klikniesz Reset. Jeśli panel nie może się połączyć, automatycznie próbuje `terracontrol.local` oraz ostatniego adresu IP zgłoszonego przez sterownik.

### 4. Region i format czasu

Otwórz ustawienia ikoną zębatki i wybierz region oraz format czasu. Wybór jest wysyłany do ESP32 i zapisywany w jego pamięci, więc zegar, harmonogramy i wyświetlacz OLED od tej pory go stosują.

## Tryby przekaźnika

| Tryb | Co robi |
|---|---|
| Ręcznie | Przekaźnik pozostaje włączony lub wyłączony, dopóki go nie przełączysz |
| Timer | Włącza przekaźnik na zadany czas, a potem wyłącza |
| Harmonogram | Codziennie włącza przekaźnik o jednej godzinie i wyłącza o innej |
| Termostat | Utrzymuje temperaturę między dwoma progami (wymaga czujnika DHT22); gdy czujnik przestanie odpowiadać, przekaźnik się wyłącza |

Ręczne przełączenie przekaźnika anuluje jego harmonogram, timer i termostat. Tryb automatyczny można też wyłączyć przyciskiem na karcie. Zakładka Termostat pojawia się tylko przy podłączonym czujniku.

## Protokół WebSocket

Wymiana odbywa się w formacie JSON przez `ws://<ip>:81/`.

**Polecenia z panelu**

| Polecenie | Przykład |
|---|---|
| Pobranie stanu | `{"cmd":"get"}` |
| Przełączenie przekaźnika | `{"cmd":"set","id":0,"on":true}` |
| Wszystkie przekaźniki | `{"cmd":"all","on":false}` |
| Timer w minutach (0 anuluje) | `{"cmd":"timer","id":1,"min":30}` |
| Harmonogram | `{"cmd":"sched","id":0,"from":"08:00","to":"20:00"}` |
| Termostat (`type` to `heat` lub `cool`) | `{"cmd":"thermo","id":1,"min":24,"max":28,"type":"heat"}` |
| Wyłączenie harmonogramu lub termostatu | `{"cmd":"mode","id":0,"mode":"manual"}` |
| Zmiana nazwy | `{"cmd":"name","id":2,"name":"Mgła"}` |
| Zmiana ikony (0–3) | `{"cmd":"icon","id":2,"icon":2}` |
| Liczba przekaźników (1–4) | `{"cmd":"count","n":3}` |
| Region | `{"cmd":"region","id":"europe_warsaw","tz":"CET-1CEST,M3.5.0,M10.5.0/3"}` |
| Format czasu | `{"cmd":"timefmt","h24":false}` |

Numeracja przekaźników w poleceniach zaczyna się od zera. Wartość `tz` to reguła strefy czasowej w formacie POSIX.

**Wiadomości ze sterownika**

- `{"type":"state", ...}` wysyłane co sekundę i przy każdej zmianie: czas, data, strefa czasowa, region, format czasu, IP, siła sygnału, czas pracy, odczyty czujnika oraz lista przekaźników z nazwami, ikonami, trybami, pozostałym czasem timera i harmonogramami
- `{"type":"event","code":"...","id":0,"val":0}` wysyłane przy ręcznym przełączeniu, starcie i końcu timera, uruchomieniu harmonogramu i zmianie ustawień; z nich panel buduje dziennik

## Struktura projektu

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

## Dodawanie języka

Cały tekst interfejsu znajduje się w plikach JSON w `web/lang/`, więc nie trzeba zmieniać kodu.

1. Skopiuj `web/lang/en.json` do nowego pliku, na przykład `web/lang/de.json`, i przetłumacz wartości.
2. Dodaj język do `web/lang/index.json`:
   ```json
   { "code": "de", "label": "DE", "locale": "de-DE" }
   ```
3. Odśwież stronę. Nowy język pojawi się w przełączniku w nagłówku.

W przypadku liczby mnogiej dodaj klucze `channels_*` dla każdej kategorii używanej w danym języku (`one`, `few`, `many`, `other`).

## Dodawanie regionu

1. Dodaj wpis do `web/data/regions.json` z unikalnym `id`, regułą POSIX w `tz` i nazwą IANA w `iana`:
   ```json
   { "id": "europe_madrid", "tz": "CET-1CEST,M3.5.0,M10.5.0/3", "iana": "Europe/Madrid" }
   ```
2. Dodaj nazwę `region_europe_madrid` do każdego pliku w `web/lang/`.

## Bezpieczeństwo

Połączenie ze sterownikiem nie wymaga hasła. Używaj TerraControl tylko w sieci domowej i nigdy nie przekierowuj portu 81 do internetu.

## Autor

Stworzone przez [@wwxriyy](https://github.com/wwxriyy).

[![Telegram](https://img.shields.io/badge/Telegram-wwxriyy-3b3b42?style=flat-square&logo=telegram&logoColor=white)](https://t.me/wwxriyy)
[![Instagram](https://img.shields.io/badge/Instagram-wwxriyy-3b3b42?style=flat-square&logo=instagram&logoColor=white)](https://instagram.com/wwxriyy)
