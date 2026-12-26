#include <WiFi.h>
#include <ESPmDNS.h>
#include <WebSocketsServer.h>
#include <ArduinoJson.h>
#include <Preferences.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <time.h>
#include <math.h>

#define HAS_DHT 0

#if HAS_DHT
#include <DHT.h>
#define DHT_PIN 15
#define DHT_TYPE DHT22
DHT dht(DHT_PIN, DHT_TYPE);
#endif

const char* WIFI_SSID = "Orange_Swiatlowod_7A88";
const char* WIFI_PASS = "wqiTNcwwGZ9szRpK95";
const char* HOSTNAME = "terracontrol";
const char* DEFAULT_TZ = "CET-1CEST,M3.5.0,M10.5.0/3";
const char* DEFAULT_REGION = "europe_warsaw";

const uint8_t NUM_RELAYS = 4;
const uint8_t RELAY_PINS[NUM_RELAYS] = {2, 4, 5, 18};
const bool RELAY_ACTIVE_LOW = true;

const uint16_t WS_PORT = 81;
const uint32_t IP_SCREEN_MS = 4000;
const uint32_t WIFI_BOOT_TIMEOUT_MS = 25000;
const uint32_t WIFI_RETRY_MS = 15000;
const uint8_t NAME_LEN = 97;
const uint8_t ICON_COUNT = 4;

enum Mode : uint8_t { MODE_MANUAL = 0, MODE_SCHEDULE = 1, MODE_THERMO = 2 };

struct Relay {
  bool on;
  Mode mode;
  bool timerActive;
  unsigned long timerEnd;
  unsigned long timerTotal;
  uint16_t schedOn;
  uint16_t schedOff;
  float tMin;
  float tMax;
  bool heat;
  uint8_t icon;
  char name[NAME_LEN];
};

Adafruit_SSD1306 display(128, 64, &Wire, -1);
WebSocketsServer webSocket(WS_PORT);
Preferences prefs;
Relay relays[NUM_RELAYS];
uint8_t activeCount = NUM_RELAYS;
char tzString[64];
char regionId[40];
bool use24h = true;

bool sensorOk = false;
float temperature = 0;
float humidity = 0;
uint8_t sensorFails = 0;
bool stateDirty = true;
bool wifiWasUp = false;

unsigned long lastLogic = 0;
unsigned long lastBroadcast = 0;
unsigned long lastDisplay = 0;
unsigned long lastSensor = 0;
unsigned long lastReconnect = 0;

bool getTime(struct tm &t) {
  return getLocalTime(&t, 0) && t.tm_year >= 124;
}

void keyName(char* buf, const char* prefix, uint8_t i) {
  snprintf(buf, 8, "%s%u", prefix, i);
}

void relayWrite(uint8_t i, bool on) {
  digitalWrite(RELAY_PINS[i], (on == RELAY_ACTIVE_LOW) ? LOW : HIGH);
}

void setRelay(uint8_t i, bool on) {
  relays[i].on = on;
  relayWrite(i, on);
  stateDirty = true;
}

void saveRelay(uint8_t i) {
  char k[8];
  Relay &r = relays[i];
  keyName(k, "n", i); prefs.putString(k, r.name);
  keyName(k, "m", i); prefs.putUChar(k, (uint8_t)r.mode);
  keyName(k, "a", i); prefs.putUShort(k, r.schedOn);
  keyName(k, "b", i); prefs.putUShort(k, r.schedOff);
  keyName(k, "s", i); prefs.putBool(k, r.on);
  keyName(k, "i", i); prefs.putUChar(k, r.icon);
  keyName(k, "tl", i); prefs.putFloat(k, r.tMin);
  keyName(k, "th", i); prefs.putFloat(k, r.tMax);
  keyName(k, "tt", i); prefs.putBool(k, r.heat);
}

bool validTz(const char* tz) {
  size_t n = strlen(tz);
  if (n < 3 || n > 63) return false;
  for (size_t i = 0; i < n; i++) {
    char c = tz[i];
    if (!(isalnum((unsigned char)c) || c == ',' || c == '.' || c == '/' || c == '-' || c == '+' || c == ':' || c == '<' || c == '>')) return false;
  }
  return true;
}

void applyTimezone() {
  setenv("TZ", tzString, 1);
  tzset();
}

void loadSettings() {
  String tz = prefs.getString("tz", DEFAULT_TZ);
  if (!validTz(tz.c_str())) tz = DEFAULT_TZ;
  strlcpy(tzString, tz.c_str(), sizeof(tzString));
  String reg = prefs.getString("reg", DEFAULT_REGION);
  strlcpy(regionId, reg.c_str(), sizeof(regionId));
  use24h = prefs.getBool("h24", true);
}

void loadRelays() {
  char k[8];
  activeCount = prefs.getUChar("cnt", NUM_RELAYS);
  if (activeCount < 1) activeCount = 1;
  if (activeCount > NUM_RELAYS) activeCount = NUM_RELAYS;
  for (uint8_t i = 0; i < NUM_RELAYS; i++) {
    Relay &r = relays[i];
    keyName(k, "n", i);
    String n = prefs.getString(k, "");
    strlcpy(r.name, n.c_str(), NAME_LEN);
    keyName(k, "m", i);
    uint8_t savedMode = prefs.getUChar(k, MODE_MANUAL);
    r.mode = savedMode == MODE_SCHEDULE ? MODE_SCHEDULE : (savedMode == MODE_THERMO ? MODE_THERMO : MODE_MANUAL);
    keyName(k, "a", i); r.schedOn = prefs.getUShort(k, 8 * 60);
    keyName(k, "b", i); r.schedOff = prefs.getUShort(k, 20 * 60);
    keyName(k, "s", i);
    r.on = (r.mode == MODE_MANUAL) ? prefs.getBool(k, false) : false;
    if (i >= activeCount) r.on = false;
    keyName(k, "tl", i); r.tMin = prefs.getFloat(k, 24.0f);
    keyName(k, "th", i); r.tMax = prefs.getFloat(k, 28.0f);
    keyName(k, "tt", i); r.heat = prefs.getBool(k, true);
    if (!(r.tMin < r.tMax)) { r.tMin = 24.0f; r.tMax = 28.0f; }
    keyName(k, "i", i);
    r.icon = prefs.getUChar(k, i % ICON_COUNT);
    if (r.icon >= ICON_COUNT) r.icon = i % ICON_COUNT;
    r.timerActive = false;
    r.timerEnd = 0;
    r.timerTotal = 0;
  }
}

int parseHM(const char* s) {
  int h, m;
  if (!s || sscanf(s, "%d:%d", &h, &m) != 2) return -1;
  if (h < 0 || h > 23 || m < 0 || m > 59) return -1;
  return h * 60 + m;
}

void formatHM(uint16_t minutes, char* out) {
  snprintf(out, 6, "%02u:%02u", minutes / 60, minutes % 60);
}

bool inWindow(int now, int on, int off) {
  if (on < off) return now >= on && now < off;
  return now >= on || now < off;
}

void sendEvent(const char* code, int id = -1, int val = 0) {
  JsonDocument doc;
  doc["type"] = "event";
  doc["code"] = code;
  if (id >= 0) doc["id"] = id;
  doc["val"] = val;
  String out;
  serializeJson(doc, out);
  webSocket.broadcastTXT(out);
}

String buildState() {
  JsonDocument doc;
  doc["type"] = "state";

  struct tm t;
  if (getTime(t)) {
    char b[12];
    strftime(b, sizeof(b), "%H:%M:%S", &t);
    doc["time"] = String(b);
    char d[12];
    strftime(d, sizeof(d), "%d.%m.%Y", &t);
    doc["date"] = String(d);
    char z[12];
    strftime(z, sizeof(z), "%Z", &t);
    doc["tz"] = String(z);
  }

  doc["ip"] = WiFi.localIP().toString();
  doc["rssi"] = WiFi.RSSI();
  doc["uptime"] = millis() / 1000;
  doc["count"] = activeCount;
  doc["region"] = String(regionId);
  doc["h24"] = use24h;
  doc["sensor"] = sensorOk;
  if (sensorOk) {
    doc["temp"] = roundf(temperature * 10.0f) / 10.0f;
    doc["hum"] = roundf(humidity * 10.0f) / 10.0f;
  }

  unsigned long now = millis();
  JsonArray arr = doc["relays"].to<JsonArray>();
  for (uint8_t i = 0; i < NUM_RELAYS; i++) {
    Relay &r = relays[i];
    JsonObject o = arr.add<JsonObject>();
    o["name"] = String(r.name);
    o["on"] = r.on;
    o["icon"] = r.icon;
    o["mode"] = r.mode == MODE_SCHEDULE ? "schedule" : (r.mode == MODE_THERMO ? "thermo" : "manual");
    long left = r.timerActive ? (long)(r.timerEnd - now) : 0;
    if (left < 0) left = 0;
    o["timer"] = left / 1000;
    o["timerTotal"] = r.timerTotal / 1000;
    char hm[6];
    formatHM(r.schedOn, hm);
    o["from"] = String(hm);
    formatHM(r.schedOff, hm);
    o["to"] = String(hm);
    o["tmin"] = roundf(r.tMin * 10.0f) / 10.0f;
    o["tmax"] = roundf(r.tMax * 10.0f) / 10.0f;
    o["type"] = r.heat ? "heat" : "cool";
  }

  String out;
  serializeJson(doc, out);
  return out;
}

void sendState(uint8_t num) {
  String s = buildState();
  webSocket.sendTXT(num, s);
}

void broadcastState() {
  lastBroadcast = millis();
  stateDirty = false;
  if (webSocket.connectedClients() == 0) return;
  String s = buildState();
  webSocket.broadcastTXT(s);
}

void runThermostat() {
  for (uint8_t i = 0; i < activeCount; i++) {
    Relay &r = relays[i];
    if (r.mode != MODE_THERMO) continue;

    if (!sensorOk) {
      if (r.on) {
        setRelay(i, false);
        sendEvent("sensor_fail", i);
      }
      continue;
    }

    bool want = r.on;
    if (r.heat) {
      if (temperature <= r.tMin) want = true;
      else if (temperature >= r.tMax) want = false;
    } else {
      if (temperature >= r.tMax) want = true;
      else if (temperature <= r.tMin) want = false;
    }

    if (want != r.on) {
      setRelay(i, want);
      sendEvent(want ? "thermo_on" : "thermo_off", i);
    }
  }
}

void runLogic() {
  unsigned long now = millis();

  for (uint8_t i = 0; i < NUM_RELAYS; i++) {
    Relay &r = relays[i];
    if (r.timerActive && (long)(now - r.timerEnd) >= 0) {
      r.timerActive = false;
      setRelay(i, false);
      saveRelay(i);
      sendEvent("timer_end", i);
    }
  }

  runThermostat();

  struct tm t;
  if (!getTime(t)) return;
  int cur = t.tm_hour * 60 + t.tm_min;

  for (uint8_t i = 0; i < activeCount; i++) {
    Relay &r = relays[i];
    if (r.mode != MODE_SCHEDULE) continue;
    bool want = inWindow(cur, r.schedOn, r.schedOff);
    if (want != r.on) {
      setRelay(i, want);
      sendEvent(want ? "sched_on" : "sched_off", i);
    }
  }
}

void handleMessage(uint8_t num, uint8_t* payload, size_t length) {
  JsonDocument doc;
  if (deserializeJson(doc, (const char*)payload, length)) return;

  const char* cmd = doc["cmd"] | "";

  if (!strcmp(cmd, "get")) {
    sendState(num);
    return;
  }

  if (!strcmp(cmd, "all")) {
    bool on = doc["on"] | false;
    for (uint8_t i = 0; i < activeCount; i++) {
      relays[i].mode = MODE_MANUAL;
      relays[i].timerActive = false;
      setRelay(i, on);
      saveRelay(i);
    }
    sendEvent(on ? "all_on" : "all_off");
    broadcastState();
    return;
  }

  if (!strcmp(cmd, "region")) {
    const char* tz = doc["tz"] | "";
    const char* rid = doc["id"] | "";
    if (!validTz(tz) || strlen(rid) == 0 || strlen(rid) >= sizeof(regionId)) return;
    strlcpy(tzString, tz, sizeof(tzString));
    strlcpy(regionId, rid, sizeof(regionId));
    prefs.putString("tz", tzString);
    prefs.putString("reg", regionId);
    applyTimezone();
    stateDirty = true;
    sendEvent("region_set");
    runLogic();
    broadcastState();
    return;
  }

  if (!strcmp(cmd, "timefmt")) {
    use24h = doc["h24"] | true;
    prefs.putBool("h24", use24h);
    stateDirty = true;
    broadcastState();
    return;
  }

  if (!strcmp(cmd, "count")) {
    int n = doc["n"] | NUM_RELAYS;
    if (n < 1) n = 1;
    if (n > NUM_RELAYS) n = NUM_RELAYS;
    for (uint8_t i = n; i < NUM_RELAYS; i++) {
      relays[i].mode = MODE_MANUAL;
      relays[i].timerActive = false;
      setRelay(i, false);
      saveRelay(i);
    }
    activeCount = n;
    prefs.putUChar("cnt", activeCount);
    stateDirty = true;
    sendEvent("count", -1, n);
    broadcastState();
    return;
  }

  int id = doc["id"] | -1;
  if (id < 0 || id >= activeCount) return;
  Relay &r = relays[id];

  if (!strcmp(cmd, "set")) {
    bool on = doc["on"] | false;
    r.mode = MODE_MANUAL;
    r.timerActive = false;
    setRelay(id, on);
    saveRelay(id);
    sendEvent(on ? "manual_on" : "manual_off", id);
  } else if (!strcmp(cmd, "timer")) {
    int mins = doc["min"] | 0;
    if (mins > 1440) mins = 1440;
    if (mins > 0) {
      r.mode = MODE_MANUAL;
      r.timerActive = true;
      r.timerTotal = (unsigned long)mins * 60000UL;
      r.timerEnd = millis() + r.timerTotal;
      setRelay(id, true);
      saveRelay(id);
      sendEvent("timer_start", id, mins);
    } else if (r.timerActive) {
      r.timerActive = false;
      stateDirty = true;
      sendEvent("timer_cancel", id);
    }
  } else if (!strcmp(cmd, "sched")) {
    int from = parseHM(doc["from"] | "");
    int to = parseHM(doc["to"] | "");
    if (from < 0 || to < 0 || from == to) return;
    r.schedOn = from;
    r.schedOff = to;
    r.mode = MODE_SCHEDULE;
    r.timerActive = false;
    saveRelay(id);
    stateDirty = true;
    sendEvent("sched_set", id);
    runLogic();
  } else if (!strcmp(cmd, "thermo")) {
    if (!sensorOk) return;
    float lo = doc["min"] | 1000.0f;
    float hi = doc["max"] | 1000.0f;
    if (lo < -20.0f || hi > 60.0f || !(lo < hi)) return;
    const char* ty = doc["type"] | "heat";
    r.tMin = lo;
    r.tMax = hi;
    r.heat = strcmp(ty, "cool") != 0;
    r.mode = MODE_THERMO;
    r.timerActive = false;
    saveRelay(id);
    stateDirty = true;
    sendEvent("thermo_set", id);
    runThermostat();
  } else if (!strcmp(cmd, "mode")) {
    r.mode = MODE_MANUAL;
    saveRelay(id);
    stateDirty = true;
    sendEvent("mode_manual", id);
  } else if (!strcmp(cmd, "icon")) {
    int ic = doc["icon"] | -1;
    if (ic < 0 || ic >= ICON_COUNT) return;
    r.icon = ic;
    saveRelay(id);
    stateDirty = true;
  } else if (!strcmp(cmd, "name")) {
    strlcpy(r.name, doc["name"] | "", NAME_LEN);
    saveRelay(id);
    stateDirty = true;
    sendEvent("renamed", id);
  }

  broadcastState();
}

void webSocketEvent(uint8_t num, WStype_t type, uint8_t* payload, size_t length) {
  if (type == WStype_CONNECTED) {
    sendState(num);
  } else if (type == WStype_TEXT) {
    handleMessage(num, payload, length);
  }
}

void readSensor() {
#if HAS_DHT
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  if (isnan(t) || isnan(h)) {
    if (sensorFails < 255) sensorFails++;
    if (sensorFails >= 3 && sensorOk) {
      sensorOk = false;
      stateDirty = true;
    }
  } else {
    sensorFails = 0;
    temperature = t;
    humidity = h;
    if (!sensorOk) sensorOk = true;
  }
#endif
}

uint8_t rssiLevel() {
  if (WiFi.status() != WL_CONNECTED) return 0;
  int r = WiFi.RSSI();
  if (r > -55) return 4;
  if (r > -67) return 3;
  if (r > -75) return 2;
  if (r > -85) return 1;
  return 0;
}

void drawWifi(int x, int y) {
  if (WiFi.status() != WL_CONNECTED) {
    display.drawLine(x, y, x + 8, y + 8, SSD1306_WHITE);
    display.drawLine(x + 8, y, x, y + 8, SSD1306_WHITE);
    return;
  }
  uint8_t level = rssiLevel();
  for (uint8_t i = 0; i < 4; i++) {
    int h = 2 + i * 2;
    if (i < level) display.fillRect(x + i * 3, y + 8 - h, 2, h, SSD1306_WHITE);
    else display.drawFastHLine(x + i * 3, y + 7, 2, SSD1306_WHITE);
  }
}

void drawCentered(const char* s, int y, uint8_t size) {
  int16_t x1, y1;
  uint16_t w, h;
  display.setTextSize(size);
  display.getTextBounds(s, 0, 0, &x1, &y1, &w, &h);
  display.setCursor((128 - (int)w) / 2, y);
  display.print(s);
}

void drawSnake(int baseY, float phase) {
  const int segs = 27;
  for (int i = 0; i < segs; i++) {
    float x = 6 + i * 4;
    float y = baseY + sinf(phase + i * 0.5f) * 5.0f;
    int rad = (i == segs - 1) ? 4 : 1 + (i * 2) / segs;
    display.fillCircle((int)x, (int)y, rad, SSD1306_WHITE);
    if (i == segs - 1) {
      display.drawPixel((int)x + 1, (int)y - 1, SSD1306_BLACK);
      display.drawLine((int)x + 4, (int)y, (int)x + 8, (int)y, SSD1306_WHITE);
      display.drawLine((int)x + 8, (int)y, (int)x + 10, (int)y - 2, SSD1306_WHITE);
      display.drawLine((int)x + 8, (int)y, (int)x + 10, (int)y + 2, SSD1306_WHITE);
    }
  }
}

void drawBoot(uint16_t frame, const char* status) {
  display.clearDisplay();
  display.setTextColor(SSD1306_WHITE);
  drawSnake(14, frame * 0.35f);

  display.setTextSize(1);
  const char* title = "TerraControl";
  int tw = strlen(title) * 6;
  int tx = (128 - tw) / 2;
  display.setCursor(tx, 31);
  display.print(title);
  display.setCursor(tx + 1, 31);
  display.print(title);

  display.drawFastHLine(24, 42, 80, SSD1306_WHITE);
  drawCentered(status, 47, 1);

  const int trackX = 14, trackW = 100, blockW = 28;
  display.drawRoundRect(trackX, 57, trackW, 6, 3, SSD1306_WHITE);
  int span = trackW - blockW - 4;
  int pos = (frame * 3) % (2 * span);
  if (pos > span) pos = 2 * span - pos;
  display.fillRoundRect(trackX + 2 + pos, 59, blockW, 2, 1, SSD1306_WHITE);
  display.display();
}

void showIpScreen() {
  String ip = WiFi.localIP().toString();
  int p1 = ip.indexOf('.');
  int p2 = ip.indexOf('.', p1 + 1);
  String a = ip.substring(0, p2 + 1);
  String b = ip.substring(p2 + 1);
  unsigned long start = millis();

  while (millis() - start < IP_SCREEN_MS) {
    webSocket.loop();
    float left = 1.0f - (float)(millis() - start) / (float)IP_SCREEN_MS;
    if (left < 0) left = 0;

    display.clearDisplay();
    display.setTextColor(SSD1306_WHITE);
    display.drawRoundRect(0, 0, 128, 64, 5, SSD1306_WHITE);
    drawCentered("WiFi connected", 5, 1);
    display.drawFastHLine(10, 15, 108, SSD1306_WHITE);
    drawCentered(a.c_str(), 19, 2);
    drawCentered(b.c_str(), 36, 2);
    display.drawRoundRect(10, 55, 108, 5, 2, SSD1306_WHITE);
    int fillW = (int)(104.0f * left);
    if (fillW > 0) display.fillRect(12, 56, fillW, 3, SSD1306_WHITE);
    display.display();
    delay(30);
  }
}

void tileRect(uint8_t idx, int &x, int &y, int &w, int &h) {
  if (activeCount == 1) {
    x = 1; y = 13; w = 126; h = 50;
  } else if (activeCount == 2) {
    x = idx * 65 + 1; y = 13; w = 62; h = 50;
  } else if (activeCount == 3) {
    if (idx < 2) { x = idx * 65 + 1; y = 13; w = 62; h = 24; }
    else { x = 1; y = 39; w = 126; h = 24; }
  } else {
    x = (idx % 2) * 65 + 1; y = 13 + (idx / 2) * 26; w = 62; h = 24;
  }
}

long makeTag(Relay &r, char* tag, size_t n) {
  long left = 0;
  if (r.timerActive) {
    left = (long)(r.timerEnd - millis()) / 1000;
    if (left < 0) left = 0;
    if (left >= 3600) snprintf(tag, n, "%ldh", (left + 3599) / 3600);
    else if (left >= 60) snprintf(tag, n, "%ldm", (left + 59) / 60);
    else snprintf(tag, n, "%lds", left);
  } else if (r.mode == MODE_SCHEDULE) {
    strlcpy(tag, "SCH", n);
  } else if (r.mode == MODE_THERMO) {
    strlcpy(tag, "THM", n);
  } else {
    strlcpy(tag, "MAN", n);
  }
  return left;
}

void drawTile(uint8_t i) {
  Relay &r = relays[i];
  int x, y, w, h;
  tileRect(i, x, y, w, h);
  uint16_t fg = r.on ? SSD1306_BLACK : SSD1306_WHITE;
  bool big = h >= 40;

  if (r.on) display.fillRoundRect(x, y, w, h, 4, SSD1306_WHITE);
  else display.drawRoundRect(x, y, w, h, 4, SSD1306_WHITE);

  display.setTextColor(fg);

  char tag[8];
  long left = makeTag(r, tag, sizeof(tag));
  const char* st = r.on ? "ON" : "OFF";

  if (!big) {
    display.setTextSize(1);
    display.setCursor(x + 5, y + 4);
    display.print('R');
    display.print(i + 1);

    int sw = strlen(st) * 12;
    display.setTextSize(2);
    display.setCursor(x + w - 3 - sw, y + 4);
    display.print(st);

    display.setTextSize(1);
    display.setCursor(x + 5, y + 13);
    display.print(tag);

    if (r.timerActive && r.timerTotal > 0) {
      int barW = w - 10;
      display.drawFastHLine(x + 5, y + 22, barW, fg);
      int fillW = (int)((float)barW * (float)left / (float)(r.timerTotal / 1000));
      if (fillW > barW) fillW = barW;
      if (fillW > 0) display.fillRect(x + 5, y + 21, fillW, 2, fg);
    }
  } else {
    display.setTextSize(1);
    display.setCursor(x + 6, y + 6);
    display.print('R');
    display.print(i + 1);

    uint8_t size = (w > 100) ? 3 : 2;
    int sw = strlen(st) * 6 * size;
    int sh = 8 * size;
    int sy = y + (h - sh) / 2 - (size == 3 ? 2 : 0);
    display.setTextSize(size);
    display.setCursor(x + (w - sw) / 2, sy);
    display.print(st);

    display.setTextSize(1);
    display.setCursor(x + 6, y + h - 14);
    display.print(tag);

    if (r.timerActive && r.timerTotal > 0) {
      int barW = w - 12;
      display.drawFastHLine(x + 6, y + h - 4, barW, fg);
      int fillW = (int)((float)barW * (float)left / (float)(r.timerTotal / 1000));
      if (fillW > barW) fillW = barW;
      if (fillW > 0) display.fillRect(x + 6, y + h - 5, fillW, 2, fg);
    }
  }

  display.setTextColor(SSD1306_WHITE);
}

void formatClock(const struct tm &t, char* out, size_t n) {
  if (use24h) {
    snprintf(out, n, "%02d:%02d:%02d", t.tm_hour, t.tm_min, t.tm_sec);
  } else {
    int h = t.tm_hour % 12;
    if (h == 0) h = 12;
    snprintf(out, n, "%2d:%02d:%02d%c", h, t.tm_min, t.tm_sec, t.tm_hour < 12 ? 'a' : 'p');
  }
}

void drawMain() {
  display.clearDisplay();
  display.setTextColor(SSD1306_WHITE);
  display.setTextSize(1);

  struct tm t;
  bool synced = getTime(t);
  display.setCursor(1, 1);
  if (synced) {
    char tb[14];
    formatClock(t, tb, sizeof(tb));
    display.print(tb);
  } else {
    display.print("--:--:--");
  }

  display.setCursor(62, 1);
  if (sensorOk) display.printf("%.1fC %d%%", temperature, (int)humidity);
  else if (synced) display.printf("%02d.%02d.%02d", t.tm_mday, t.tm_mon + 1, t.tm_year % 100);

  drawWifi(117, 1);
  display.drawFastHLine(0, 10, 128, SSD1306_WHITE);

  for (uint8_t i = 0; i < activeCount; i++) drawTile(i);
  display.display();
}

void onWifiConnected() {
  Serial.print("IP: ");
  Serial.println(WiFi.localIP());
  MDNS.end();
  if (MDNS.begin(HOSTNAME)) MDNS.addService("ws", "tcp", WS_PORT);
  stateDirty = true;
  showIpScreen();
}

void handleWifi() {
  bool up = WiFi.status() == WL_CONNECTED;
  if (up && !wifiWasUp) onWifiConnected();
  if (!up && millis() - lastReconnect > WIFI_RETRY_MS) {
    lastReconnect = millis();
    WiFi.disconnect();
    WiFi.begin(WIFI_SSID, WIFI_PASS);
  }
  wifiWasUp = up;
}

void setup() {
  Serial.begin(115200);

  for (uint8_t i = 0; i < NUM_RELAYS; i++) {
    digitalWrite(RELAY_PINS[i], RELAY_ACTIVE_LOW ? HIGH : LOW);
    pinMode(RELAY_PINS[i], OUTPUT);
  }

  Wire.begin(21, 22);
  Wire.setClock(400000);
  if (!display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) Serial.println("OLED not found");
  display.setTextWrap(false);

#if HAS_DHT
  dht.begin();
#endif

  prefs.begin("terra", false);
  loadSettings();
  loadRelays();
  for (uint8_t i = 0; i < NUM_RELAYS; i++) relayWrite(i, relays[i].on);

  configTzTime(tzString, "pool.ntp.org", "time.google.com");

  WiFi.mode(WIFI_STA);
  WiFi.setHostname(HOSTNAME);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASS);

  unsigned long start = millis();
  uint16_t frame = 0;
  while (WiFi.status() != WL_CONNECTED && millis() - start < WIFI_BOOT_TIMEOUT_MS) {
    drawBoot(frame++, "Connecting to Wi-Fi");
    delay(40);
  }

  webSocket.begin();
  webSocket.onEvent(webSocketEvent);
  lastReconnect = millis();
}

void loop() {
  webSocket.loop();
  handleWifi();

  unsigned long now = millis();

  if (now - lastLogic >= 200) {
    lastLogic = now;
    runLogic();
  }

  if (now - lastSensor >= 2500) {
    lastSensor = now;
    readSensor();
  }

  if (stateDirty || now - lastBroadcast >= 1000) broadcastState();

  if (now - lastDisplay >= 250) {
    lastDisplay = now;
    drawMain();
  }
}
