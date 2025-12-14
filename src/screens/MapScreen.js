import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
  Linking,
} from "react-native";
import MapView, { Marker, Callout, UrlTile } from "react-native-maps";
import * as Location from "expo-location";

export default function MapScreen() {
  const [region, setRegion] = useState(null);
  const [pharmacies, setPharmacies] = useState([]);
  const [loadingPharmacies, setLoadingPharmacies] = useState(false);
  const mapRef = useRef(null);

  // Récupère la position avec la meilleure précision possible
  const getAccurateLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Erreur",
        "Permission de localisation refusée. Active-la dans les paramètres."
      );
      throw new Error("Permission not granted");
    }

    const loc = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced, // 'Highest' can cause issues on some emulators/devices
      timeout: 20000,
      maximumAge: 10000, 
    });

    console.log("POSITION", loc);
    return loc;
  };

  useEffect(() => {
    (async () => {
      try {
        const loc = await getAccurateLocation();

        const currentRegion = {
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        };

        setRegion(currentRegion);
        fetchNearbyPharmacies(loc.coords.latitude, loc.coords.longitude);
      } catch (e) {
        console.log("Location error", e);
      }
    })();
  }, []);

  const fetchNearbyPharmacies = async (lat, lng) => {
    try {
      setLoadingPharmacies(true);

      const radiusMeters = 3000;
      const overpassUrl = "https://overpass-api.de/api/interpreter";
      const query = `
        [out:json][timeout:25];
        (
          node["amenity"="pharmacy"](around:${radiusMeters},${lat},${lng});
          way["amenity"="pharmacy"](around:${radiusMeters},${lat},${lng});
          relation["amenity"="pharmacy"](around:${radiusMeters},${lat},${lng});
        );
        out center;
      `;

      const response = await fetch(overpassUrl, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `data=${encodeURIComponent(query)}`,
      });

      const data = await response.json();

      const mapped =
        (data.elements || [])
          .map((el) => {
            const latEl = el.lat || (el.center && el.center.lat);
            const lonEl = el.lon || (el.center && el.center.lon);
            if (latEl == null || lonEl == null) return null;

            return {
              id: `${el.type}-${el.id}`,
              name: (el.tags && el.tags.name) || "Pharmacie",
              address:
                (el.tags && el.tags["addr:street"]) ||
                (el.tags && el.tags["addr:full"]) ||
                "",
              latitude: latEl,
              longitude: lonEl,
            };
          })
          .filter(Boolean) || [];

      setPharmacies(mapped);
      setLoadingPharmacies(false);
    } catch (e) {
      console.log("Fetch pharmacies error", e);
      Alert.alert("Erreur", "Erreur réseau lors du chargement des pharmacies.");
      setLoadingPharmacies(false);
    }
  };

  // Bouton pour recentrer sur ta position réelle
  const recenterOnUser = async () => {
    try {
      const loc = await getAccurateLocation();

      const newRegion = {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      };

      setRegion(newRegion);
      if (mapRef.current) {
        mapRef.current.animateToRegion(newRegion, 800);
      }

      fetchNearbyPharmacies(loc.coords.latitude, loc.coords.longitude);
    } catch (e) {
      console.log("Recenter error", e);
      Alert.alert(
        "Erreur",
        "Impossible de mettre à jour ta position. Vérifie le GPS de ton téléphone."
      );
    }
  };

  const openInOSM = (pharma) => {
    const url = `https://www.openstreetmap.org/directions?to=${pharma.latitude},${pharma.longitude}`;
    Linking.openURL(url);
  };

  if (!region) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#22c55e" />
        <Text style={styles.loadingText}>Localisation en cours...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        region={region}
        showsUserLocation
        showsMyLocationButton
      >
        {/* Tuiles : serveur compatible mobile (pas tile.openstreetmap.org) */}
        <UrlTile
          urlTemplate="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
          maximumZ={19}
          flipY={false}
        />

        {pharmacies.map((pharma) => (
          <Marker
            key={pharma.id}
            coordinate={{
              latitude: pharma.latitude,
              longitude: pharma.longitude,
            }}
            title={pharma.name}
            pinColor="#22c55e"
          >
            <Callout onPress={() => openInOSM(pharma)}>
              <View style={{ maxWidth: 220 }}>
                <Text style={{ fontWeight: "700" }}>{pharma.name}</Text>
                {pharma.address ? (
                  <Text style={{ marginTop: 2, fontSize: 12 }}>
                    {pharma.address}
                  </Text>
                ) : null}
                <Text style={{ marginTop: 6, fontSize: 12, color: "#22c55e" }}>
                  Appuie ici pour ouvrir dans OpenStreetMap
                </Text>
              </View>
            </Callout>
          </Marker>
        ))}
      </MapView>

      <View style={styles.overlay}>
        <View style={styles.overlayTopRow}>
          <View>
            <Text style={styles.overlayTitle}>Pharmacies à proximité</Text>
            <Text style={styles.overlaySubtitle}>
              Carte centrée sur ta position (GPS haute précision).
            </Text>
            {loadingPharmacies && (
              <Text style={styles.loadingSmall}>
                Chargement des pharmacies...
              </Text>
            )}
          </View>

          {/* Bouton ↻ : recharge autour de la position actuelle */}
          <TouchableOpacity style={styles.refreshBtn} onPress={recenterOnUser}>
            <Text style={styles.refreshText}>📍</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0f172a",
  },
  loadingText: { marginTop: 12, color: "#e5f3ff" },
  overlay: {
    position: "absolute",
    top: 50,
    left: 16,
    right: 16,
    backgroundColor: "rgba(15,23,42,0.9)",
    borderRadius: 16,
    padding: 14,
  },
  overlayTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  overlayTitle: { color: "#e5f3ff", fontSize: 16, fontWeight: "700" },
  overlaySubtitle: { color: "#9ca3af", fontSize: 12, marginTop: 4 },
  loadingSmall: { color: "#9ca3af", fontSize: 11, marginTop: 4 },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#22c55e",
    alignItems: "center",
    justifyContent: "center",
  },
  refreshText: { color: "#fff", fontWeight: "800", fontSize: 18 },
});
