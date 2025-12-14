#include <ESP8266WiFi.h>
#include <Firebase_ESP_Client.h> 
#include <addons/TokenHelper.h>
#include <addons/RTDBHelper.h>

#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <ArduinoJson.h>
#include <NTPClient.h>
#include <WiFiUdp.h>


#define USER_ID "user_1765230530083_nfm9royw0" 

#define WIFI_SSID "globalnet"
#define WIFI_PASSWORD "changeme"


#define API_KEY "AIzaSyCBZihevz29zYZcfX5bXQdSkkwfRwLQm4o"
#define DATABASE_URL "misty-358e1-default-rtdb.europe-west1.firebasedatabase.app"


#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64
#define OLED_RESET -1 
Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, OLED_RESET);

#define BUZZER_PIN 14 // D5 sur NodeMCU

WiFiUDP udp;
NTPClient timeClient(udp, "pool.ntp.org", 3600, 60000); // UTC+1

FirebaseData firebaseData;
FirebaseAuth auth;
FirebaseConfig config;

bool screenDetected = false;

static const unsigned char PROGMEM image_medicine_bits[] ={
  0x1f,0x00,0x7f,0xc0,0x60,0xe0,0xf0,0x70,0xf0,0x38,0xe0,0x3c,0xf0,0xfe,
  0xf1,0xc6,0x73,0x83,0x77,0x03,0x3e,0x03,0x1c,0x03,0x0e,0x03,0x07,0x06,
  0x03,0xfe,0x00,0xf8
};


bool scanForOLED() {
  byte error, address;
  for (address = 1; address < 127; address++) {
    Wire.beginTransmission(address);
    error = Wire.endTransmission();
    if (error == 0 && address == 0x3C) return true;
  }
  return false;
}

void showInitScreen(const char* message) {
  if (!screenDetected) return;
  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(0, 0);
  display.print(message);
  display.display();
}

void showCurrentTime(const String& timeString) {
  if (!screenDetected) return;
  display.clearDisplay();
  display.setTextSize(2);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(30, 25);
  display.print(timeString);
  display.setTextSize(1);
  display.setCursor(0, 0);
  display.print("Suivi Medicaments");
  display.display();
}

void showMedicationReminder(const String& medName, const String& dosage, const String& timeString) {
  if (!screenDetected) return;
  display.clearDisplay();
  display.drawBitmap(0, 10, image_medicine_bits, 16, 16, SSD1306_WHITE);
  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(22, 10);
  display.println(medName);
  display.setCursor(22, 22);
  if(dosage.length() > 0) display.println(dosage.substring(0, 15));
  else display.println("Prendre maintenant");
  display.setTextSize(2);
  display.setCursor(30, 45);
  display.print(timeString);
  display.display();
}

void setup() {
  Serial.begin(115200);
  Wire.begin(D2, D1); 
  
  pinMode(BUZZER_PIN, OUTPUT);
  digitalWrite(BUZZER_PIN, LOW);

  // Init OLED
  screenDetected = scanForOLED();
  if (screenDetected) {
    display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
    display.clearDisplay();
    display.display();
  }

  showInitScreen("Connexion WiFi...");
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  showInitScreen("WiFi Connecte!");
  Serial.println("\nWiFi OK");
  delay(1000);

  // Init NTP
  showInitScreen("Init Heure...");
  timeClient.begin();
  timeClient.update();
  Serial.println("Heure OK");
  delay(500);

  // Config Firebase
  showInitScreen("Connexion Firebase...");
  config.api_key = API_KEY;
  config.database_url = DATABASE_URL;

  // IMPORTANT: Si les règles sont publiques (.read: true, .write: true), 
  // on peut utiliser le mode test pour éviter les problèmes d'authentification.
  config.signer.test_mode = true;
  
  // Plus besoin de signUp si on est en test_mode avec règles publiques
  // Si vous voulez sécuriser plus tard, il faudra remettre l'auth.
  
  Firebase.begin(&config, &auth);
  Firebase.reconnectWiFi(true);

  // Increase buffer size to handle larger JSON payloads
  firebaseData.setBSSLBufferSize(4096, 1024);

  // Attendre un peu que la connexion s'établisse
  showInitScreen("Attente Firebase...");
  unsigned long start = millis();
  while (!Firebase.ready() && millis() - start < 10000) {
    delay(100);
  }

  if (Firebase.ready()) {
    showInitScreen("Firebase Ready!");
    
    // Test d'écriture pour vérifier les permissions
    Serial.println("Test Ecriture sur /esp_status...");
    if (Firebase.RTDB.setString(&firebaseData, "/esp_status", "Connecté")) {
      Serial.println("Ecriture REUSSIE ! Permissions OK.");
    } else {
      Serial.print("ECHEC Ecriture: ");
      Serial.println(firebaseData.errorReason());
    }
  } else {
    showInitScreen("Firebase Timeout"); 
  }
  delay(1000);
}

void loop() {
  timeClient.update();
  int h = timeClient.getHours();
  int m = timeClient.getMinutes();
  String timeString = (h < 10 ? "0" : "") + String(h) + ":" + (m < 10 ? "0" : "") + String(m);
  
  showCurrentTime(timeString);

  if (Firebase.ready()) {
    // Lecture de TOUS les utilisateurs
    String path = "/users";
    Serial.print("Scan de: "); Serial.println(path); 

    if (Firebase.RTDB.getJSON(&firebaseData, path)) {
      String jsonStr = firebaseData.jsonString();
      
      // Verif rapide si vide
      if (jsonStr.length() < 5 || jsonStr == "null") {
        Serial.println("Aucune donnee utilisateurs.");
      } else {
         // Augmentation de la taille du buffer pour lire tous les users
         DynamicJsonDocument doc(4096);
         DeserializationError error = deserializeJson(doc, jsonStr);
         
         if (!error) {
           JsonObject users = doc.as<JsonObject>();
           
           // Itere sur chaque utilisateur (clé = userId)
           for (JsonPair userPair : users) {
             String currentUserId = userPair.key().c_str();
             JsonObject userObj = userPair.value().as<JsonObject>();

             if (userObj.containsKey("medications")) {
                JsonVariant meds = userObj["medications"];
                
                // Fonction locale pour verifier 1 medicament
                auto checkMed = [&](JsonObject med) {
                    if (med.isNull()) return;
                    String mName = med["name"] | "Inconnu";
                    String mTime = med["time"] | "";
                    String mDesc = med["description"] | "";

                    if (mTime == timeString) {
                         Serial.println("!!! ALERTE pour " + currentUserId + " : " + mName);
                         showMedicationReminder(mName, mDesc, timeString);
                         
                         // 5 BIPS RAPIDES
                         for(int i=0; i<5; i++) {
                            digitalWrite(BUZZER_PIN, HIGH); delay(100);
                            digitalWrite(BUZZER_PIN, LOW); delay(100);
                         }
                         // Petit delai pour ne pas re-sonner instantanément si plusieurs meds
                         delay(1000); 
                    }
                };

                // Gère les deux formats (Array ou Object)
                if (meds.is<JsonArray>()) {
                   for (JsonObject med : meds.as<JsonArray>()) checkMed(med);
                } else if (meds.is<JsonObject>()) {
                   for (JsonPair p : meds.as<JsonObject>()) checkMed(p.value().as<JsonObject>());
                }
             }
           }
         } else {
             Serial.print("Erreur JSON: ");
             Serial.println(error.c_str());
         }
      }
    } else {
      Serial.print("Erreur GET: ");
      Serial.println(firebaseData.errorReason());
    }
  }

  // Verification toutes les 10 secondes
  delay(10000); 
}