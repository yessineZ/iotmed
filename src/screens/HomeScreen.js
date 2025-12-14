// src/screens/HomeScreen.js
import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Alert,
} from "react-native";
import { useIsFocused, useNavigation } from "@react-navigation/native";
import { loadMedications, saveMedications } from "../../storage";
import {
  cancelNotification,
  scheduleDailyNotification,
} from "../../notifications";

// ---------- Helpers temps ----------

const parseTime = (timeStr) => {
  if (!timeStr) return { hour: NaN, minute: NaN };
  const [h, m] = timeStr.split(":").map((v) => parseInt(v, 10));
  return { hour: h, minute: m };
};

// timestamp de la prochaine prise (aujourd’hui ou demain)
const getNextExecutionTs = (med) => {
  const { hour, minute } = parseTime(med.time);
  if (isNaN(hour) || isNaN(minute)) return Number.MAX_SAFE_INTEGER;

  const now = new Date();
  const target = new Date(now.getTime());
  target.setHours(hour, minute, 0, 0);

  // si l'heure est déjà passée, on bascule à demain
  if (target.getTime() < now.getTime()) {
    target.setDate(target.getDate() + 1);
  }
  return target.getTime();
};

// ms avant l’heure cible
const getMsUntilTime = (timeStr) => {
  const { hour, minute } = parseTime(timeStr);
  if (isNaN(hour) || isNaN(minute)) return 0;

  const now = new Date();
  const target = new Date(now.getTime());
  target.setHours(hour, minute, 0, 0);

  // IMPORTANT: seulement si la cible est STRICTEMENT dans le passé, on ajoute 1 jour
  // => à 01:19 pour 01:20, on reste aujourd’hui (pas +1 jour)
  if (target.getTime() < now.getTime()) {
    target.setDate(target.getDate() + 1);
  }

  return target.getTime() - now.getTime();
};

const formatCountdown = (ms) => {
  if (ms == null) return "";
  if (ms <= 0) return "C’est l’heure !";

  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (x) => (x < 10 ? "0" + x : "" + x);

  if (h > 0) return `${pad(h)}:${pad(m)}:${pad(s)}`;
  return `${pad(m)}:${pad(s)}`;
};

// ---------- Écran Home ----------

export default function HomeScreen() {
  const [medications, setMedications] = useState([]);
  const [nextCountdown, setNextCountdown] = useState(null);
  const isFocused = useIsFocused();
  const navigation = useNavigation();
  const intervalRef = useRef(null);

  // Charger les médicaments quand l’écran revient au focus
  useEffect(() => {
    if (isFocused) {
      (async () => {
        const meds = await loadMedications();
        setMedications(meds);
      })();
    }
  }, [isFocused]);

  // Médicament le plus proche dans le temps (prochaine prise)
  const nextMedication =
    medications.length > 0
      ? [...medications].sort(
          (a, b) => getNextExecutionTs(a) - getNextExecutionTs(b)
        )[0]
      : null;

  // Compteur + (option) marquage automatique
  useEffect(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    if (!nextMedication) {
      setNextCountdown(null);
      return;
    }

    const updateCountdown = async () => {
      const ms = getMsUntilTime(nextMedication.time);
      setNextCountdown(ms);

      // Si tu ne veux PAS marquer auto, commente ce bloc
      if (ms <= 0 && nextMedication.status !== "done") {
        const todayISO = new Date().toISOString();
        const current = await loadMedications();
        const updated = current.map((m) =>
          m.id === nextMedication.id
            ? { ...m, status: "done", takenDate: todayISO }
            : m
        );
        await saveMedications(updated);
        setMedications(updated);
      }
    };

    updateCountdown();
    intervalRef.current = setInterval(updateCountdown, 1000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [nextMedication]);

  // ---------- Actions ----------

  const deleteMedication = async (med) => {
    Alert.alert("Supprimer", `Supprimer le médicament "${med.name}" ?`, [
      { text: "Annuler", style: "cancel" },
      {
        text: "Supprimer",
        style: "destructive",
        onPress: async () => {
          if (med.notificationId) {
            await cancelNotification(med.notificationId);
          }
          const current = await loadMedications();
          const filtered = current.filter((m) => m.id !== med.id);
          await saveMedications(filtered);
          setMedications(filtered);
        },
      },
    ]);
  };

  // Marquer comme pris manuellement + reprogrammer pour le prochain jour
  const markAsTaken = async (med) => {
    const { hour, minute } = parseTime(med.time);

    // Annuler l’ancienne notif si elle existe
    if (med.notificationId) {
      await cancelNotification(med.notificationId);
    }

    // Reprogrammer une nouvelle notif pour la même heure (prochaine occurrence)
    const newNotificationId = await scheduleDailyNotification({
      id: med.id,
      title: `Prendre : ${med.name}`,
      body: med.description || `Heure de prise : ${med.time}`,
      hour,
      minute,
    });

    const todayISO = new Date().toISOString();
    const current = await loadMedications();
    const updated = current.map((m) =>
      m.id === med.id
        ? {
            ...m,
            status: "done",
            takenDate: todayISO,
            notificationId: newNotificationId,
          }
        : m
    );
    await saveMedications(updated);
    setMedications(updated);
  };

  const renderItem = ({ item }) => (
    <View style={styles.medCard}>
      <View style={styles.medLeft}>
        <Text style={styles.medName}>{item.name}</Text>
        {item.description ? (
          <Text style={styles.medDesc} numberOfLines={1}>
            {item.description}
          </Text>
        ) : null}
        {item.phoneNumber ? (
          <Text style={styles.medPhone}>Appel : {item.phoneNumber}</Text>
        ) : null}
        {item.status === "done" && (
          <View style={styles.statusPill}>
            <Text style={styles.statusPillText}>Pris</Text>
          </View>
        )}
      </View>

      <View style={styles.medRight}>
        <Text style={styles.medTime}>{item.time}</Text>

        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.actionTake}
            onPress={() => markAsTaken(item)}
          >
            <Text style={styles.actionTakeText}>C’est bon</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionDelete}
            onPress={() => deleteMedication(item)}
          >
            <Text style={styles.actionDeleteIcon}>🗑</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  // ---------- UI ----------

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.appName}>DailyCare</Text>
        <Text style={styles.subtitle}>Ne rate plus aucun médicament</Text>

        <View style={styles.nextCard}>
          <Text style={styles.nextTitle}>Prochain rappel</Text>
          {nextMedication ? (
            <>
              <Text style={styles.nextMedName}>{nextMedication.name}</Text>
              <Text style={styles.nextTime}>{nextMedication.time}</Text>
              {nextMedication.description ? (
                <Text style={styles.nextDesc} numberOfLines={2}>
                  {nextMedication.description}
                </Text>
              ) : null}
              {nextCountdown != null && (
                <Text style={styles.nextCountdown}>
                  Temps restant : {formatCountdown(nextCountdown)}
                </Text>
              )}
              <TouchableOpacity
                style={styles.nextTakeButton}
                onPress={() => markAsTaken(nextMedication)}
              >
                <Text style={styles.nextTakeButtonText}>C’est fait</Text>
              </TouchableOpacity>
            </>
          ) : (
            <Text style={styles.nextEmpty}>Aucun rappel programmé.</Text>
          )}
        </View>
      </View>

      {/* Corps */}
      <View style={styles.content}>
        <TouchableOpacity
          style={styles.mapButton}
          onPress={() => navigation.navigate("Map")}
        >
          <Text style={styles.mapButtonText}>
            Voir les pharmacies à proximité
          </Text>
        </TouchableOpacity>

        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>Mes médicaments</Text>
          <Text style={styles.listCount}>{medications.length} au total</Text>
        </View>

        <FlatList
          data={medications}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              Ajoute ton premier médicament avec le bouton +.
            </Text>
          }
        />
      </View>

      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate("AddMedication")}
      >
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0f172a" },

  header: {
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 24,
    backgroundColor: "#0f172a",
  },
  appName: {
    fontSize: 26,
    fontWeight: "800",
    color: "#e5f3ff",
  },
  subtitle: {
    marginTop: 4,
    color: "#9ca3af",
    fontSize: 14,
  },
  nextCard: {
    marginTop: 20,
    backgroundColor: "#1d283a",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#38bdf8",
  },
  nextTitle: { color: "#9ca3af", fontSize: 13, marginBottom: 4 },
  nextMedName: { color: "#e5f3ff", fontSize: 18, fontWeight: "700" },
  nextTime: {
    color: "#38bdf8",
    fontSize: 24,
    fontWeight: "800",
    marginVertical: 4,
  },
  nextDesc: { color: "#9ca3af", fontSize: 13 },
  nextEmpty: { color: "#9ca3af", fontSize: 13 },
  nextCountdown: {
    marginTop: 8,
    color: "#bbf7d0",
    fontSize: 13,
  },
  nextTakeButton: {
    marginTop: 10,
    alignSelf: "flex-start",
    backgroundColor: "#22c55e",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  nextTakeButtonText: {
    color: "#ecfdf5",
    fontWeight: "600",
    fontSize: 13,
  },

  content: {
    flex: 1,
    backgroundColor: "#f9fafb",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: 16,
    paddingTop: 16,
    paddingHorizontal: 16,
  },

  mapButton: {
    backgroundColor: "#0f766e",
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 12,
  },
  mapButtonText: {
    color: "#ecfeff",
    fontWeight: "600",
    fontSize: 14,
  },

  listHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  listTitle: { fontSize: 18, fontWeight: "700", color: "#020617" },
  listCount: { fontSize: 13, color: "#6b7280" },
  list: { paddingBottom: 100 },
  emptyText: {
    marginTop: 16,
    textAlign: "center",
    color: "#9ca3af",
    fontSize: 13,
  },

  medCard: {
    flexDirection: "row",
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    elevation: 1,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  medLeft: { flex: 1 },
  medName: { fontSize: 16, fontWeight: "700", color: "#111827" },
  medDesc: { fontSize: 13, color: "#6b7280", marginTop: 2 },
  medPhone: { fontSize: 12, color: "#0ea5e9", marginTop: 4 },

  statusPill: {
    marginTop: 6,
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: "#dcfce7",
  },
  statusPillText: {
    fontSize: 11,
    color: "#15803d",
    fontWeight: "600",
  },

  medRight: { alignItems: "flex-end", justifyContent: "space-between" },

  medTime: { fontSize: 16, fontWeight: "700", color: "#0ea5e9" },

  actionsRow: {
    flexDirection: "row",
    marginTop: 8,
    alignItems: "center",
  },
  actionTake: {
    backgroundColor: "#22c55e",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginRight: 8,
  },
  actionTakeText: {
    color: "#ecfdf5",
    fontSize: 12,
    fontWeight: "600",
  },

  actionDelete: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fee2e2",
  },
  actionDeleteIcon: {
    fontSize: 14,
    color: "#b91c1c",
  },

  fab: {
    position: "absolute",
    right: 20,
    bottom: 30,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#22c55e",
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
  },
  fabText: { fontSize: 28, color: "#ffffff", fontWeight: "800" },
});
