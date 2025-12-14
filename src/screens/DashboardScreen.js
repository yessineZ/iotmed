// src/screens/DashboardScreen.js
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Alert,
} from "react-native";
import moment from "moment";
import "moment/locale/fr";
import { loadMedications, saveMedications } from "../../storage";
import { cancelNotification } from "../../notifications";

moment.locale("fr");

export default function DashboardScreen() {
  const [medications, setMedications] = useState([]);
  const [selectedDate, setSelectedDate] = useState(moment()); // aujourd’hui
  const [viewMode, setViewMode] = useState("day"); // 'day' | 'month' | 'year'

  useEffect(() => {
    (async () => {
      const meds = await loadMedications();
      setMedications(meds);
    })();
  }, []);

  // Helpers de navigation de date
  const changeDay = (delta) =>
    setSelectedDate((d) => d.clone().add(delta, "day"));
  const changeMonth = (delta) =>
    setSelectedDate((d) => d.clone().add(delta, "month"));
  const changeYear = (delta) =>
    setSelectedDate((d) => d.clone().add(delta, "year"));

  const today = moment();
  const sameDay = selectedDate.isSame(today, "day");
  const sameMonth = selectedDate.isSame(today, "month");
  const sameYear = selectedDate.isSame(today, "year");

  // ----- FILTRES PAR DATE -----
  const filteredMeds = medications.filter((m) => {
    // on ne regarde que les médicaments pris
    if (m.status !== "done" || !m.takenDate) return false;

    const taken = moment(m.takenDate);

    if (viewMode === "day") {
      return taken.isSame(selectedDate, "day");
    }
    if (viewMode === "month") {
      return taken.isSame(selectedDate, "month");
    }
    if (viewMode === "year") {
      return taken.isSame(selectedDate, "year");
    }
    return false;
  });

  const deleteDoneMedication = async (med) => {
    Alert.alert("Supprimer", `Supprimer ce médicament marqué comme pris ?`, [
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

  const renderItem = ({ item }) => (
    <View style={styles.medCard}>
      <View>
        <Text style={styles.medName}>{item.name}</Text>
        {item.description ? (
          <Text style={styles.medDesc} numberOfLines={1}>
            {item.description}
          </Text>
        ) : null}
        {item.status === "done" && (
          <Text style={styles.statusDone}>
            Pris le {moment(item.takenDate).format("DD/MM/YYYY")}
          </Text>
        )}
      </View>
      <View style={styles.medRight}>
        <Text style={styles.medTime}>{item.time}</Text>
        {item.status === "done" && (
          <TouchableOpacity
            style={styles.deletePill}
            onPress={() => deleteDoneMedication(item)}
          >
            <Text style={styles.deletePillText}>✕ Retirer</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  const statsCount = filteredMeds.length;

  return (
    <View style={styles.container}>
      <View className={styles.header}>
        <Text style={styles.title}>Dashboard</Text>
        <Text style={styles.subtitle}>
          Vue{" "}
          {viewMode === "day"
            ? "jour (pris)"
            : viewMode === "month"
            ? "mois"
            : "année"}
        </Text>
      </View>

      {/* Switch jour / mois / année */}
      <View style={styles.segment}>
        <TouchableOpacity
          style={[
            styles.segmentBtn,
            viewMode === "day" && styles.segmentBtnActive,
          ]}
          onPress={() => setViewMode("day")}
        >
          <Text
            style={[
              styles.segmentText,
              viewMode === "day" && styles.segmentTextActive,
            ]}
          >
            Jour
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.segmentBtn,
            viewMode === "month" && styles.segmentBtnActive,
          ]}
          onPress={() => setViewMode("month")}
        >
          <Text
            style={[
              styles.segmentText,
              viewMode === "month" && styles.segmentTextActive,
            ]}
          >
            Mois
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.segmentBtn,
            viewMode === "year" && styles.segmentBtnActive,
          ]}
          onPress={() => setViewMode("year")}
        >
          <Text
            style={[
              styles.segmentText,
              viewMode === "year" && styles.segmentTextActive,
            ]}
          >
            Année
          </Text>
        </TouchableOpacity>
      </View>

      {/* Navigation date */}
      <View style={styles.dateRow}>
        <TouchableOpacity
          style={styles.navBtn}
          onPress={() =>
            viewMode === "day"
              ? changeDay(-1)
              : viewMode === "month"
              ? changeMonth(-1)
              : changeYear(-1)
          }
        >
          <Text style={styles.navText}>{"<"}</Text>
        </TouchableOpacity>
        <View>
          <Text style={styles.dateTextMain}>
            {viewMode === "day"
              ? selectedDate.format("dddd D MMMM YYYY")
              : viewMode === "month"
              ? selectedDate.format("MMMM YYYY")
              : selectedDate.format("YYYY")}
          </Text>
          <Text style={styles.dateTextSub}>
            {viewMode === "day" && sameDay
              ? "Aujourd’hui"
              : viewMode === "month" && sameMonth
              ? "Mois actuel"
              : viewMode === "year" && sameYear
              ? "Année actuelle"
              : ""}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.navBtn}
          onPress={() =>
            viewMode === "day"
              ? changeDay(1)
              : viewMode === "month"
              ? changeMonth(1)
              : changeYear(1)
          }
        >
          <Text style={styles.navText}>{">"}</Text>
        </TouchableOpacity>
      </View>

      {/* Carte stats */}
      <View style={styles.statsCard}>
        <View>
          <Text style={styles.statsLabel}>
            {viewMode === "day" ? "Médicaments pris" : "Médicaments pris"}
          </Text>
          <Text style={styles.statsValue}>{statsCount}</Text>
        </View>
        <View style={styles.statsBadge}>
          <Text style={styles.statsBadgeText}>
            {viewMode === "day"
              ? "Ce jour"
              : viewMode === "month"
              ? "Ce mois"
              : "Cette année"}
          </Text>
        </View>
      </View>

      {/* Liste */}
      <Text style={styles.sectionTitle}>
        {viewMode === "day"
          ? "Pris ce jour"
          : viewMode === "month"
          ? "Pris ce mois"
          : "Pris cette année"}
      </Text>
      <FlatList
        data={filteredMeds}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={{ paddingBottom: 40 }}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            Aucun médicament pris pour cette période.
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0f172a", paddingTop: 56 },
  header: { paddingHorizontal: 20, marginBottom: 12 },
  title: { fontSize: 24, fontWeight: "800", color: "#e5f3ff" },
  subtitle: { marginTop: 4, color: "#9ca3af", fontSize: 13 },

  segment: {
    flexDirection: "row",
    backgroundColor: "#020617",
    borderRadius: 999,
    marginHorizontal: 20,
    padding: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 999,
    alignItems: "center",
  },
  segmentBtnActive: { backgroundColor: "#22c55e" },
  segmentText: { color: "#9ca3af", fontSize: 13, fontWeight: "600" },
  segmentTextActive: { color: "#f9fafb" },

  dateRow: {
    marginTop: 16,
    marginHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#1e293b",
    alignItems: "center",
    justifyContent: "center",
  },
  navText: { color: "#e5f3ff", fontSize: 18, fontWeight: "700" },
  dateTextMain: {
    color: "#e5f3ff",
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
  },
  dateTextSub: { color: "#64748b", fontSize: 12, textAlign: "center" },

  statsCard: {
    marginTop: 16,
    marginHorizontal: 20,
    backgroundColor: "#1d283a",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: "#38bdf8",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  statsLabel: { color: "#cbd5f5", fontSize: 13 },
  statsValue: {
    color: "#e5f3ff",
    fontSize: 28,
    fontWeight: "800",
    marginTop: 4,
  },
  statsBadge: {
    backgroundColor: "#0f766e",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  statsBadgeText: { color: "#ccfbf1", fontSize: 12, fontWeight: "600" },

  sectionTitle: {
    marginTop: 20,
    marginHorizontal: 20,
    color: "#e5f3ff",
    fontSize: 15,
    fontWeight: "600",
  },
  medCard: {
    marginTop: 10,
    marginHorizontal: 20,
    backgroundColor: "#f9fafb",
    borderRadius: 14,
    padding: 14,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  medName: { fontSize: 15, fontWeight: "700", color: "#0f172a" },
  medDesc: { fontSize: 12, color: "#6b7280", marginTop: 2 },
  statusDone: { fontSize: 11, color: "#16a34a", marginTop: 4 },

  medRight: { alignItems: "flex-end", justifyContent: "space-between" },
  medTime: { fontSize: 15, fontWeight: "700", color: "#0ea5e9" },
  deletePill: {
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "#fee2e2",
  },
  deletePillText: { fontSize: 11, color: "#b91c1c", fontWeight: "600" },

  emptyText: {
    marginTop: 16,
    textAlign: "center",
    color: "#9ca3af",
    fontSize: 13,
  },
});
