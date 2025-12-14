// src/screens/AddMedicationScreen.js
import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { loadMedications, saveMedications } from "../../storage";
import { scheduleDailyNotification } from "../../notifications";

export default function AddMedicationScreen() {
  const navigation = useNavigation();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [time, setTime] = useState("08:00");
  const [phoneNumber, setPhoneNumber] = useState("");

  const parseTime = (t) => {
    if (!t) return { hour: NaN, minute: NaN };
    const clean = t.trim();
    const parts = clean.split(":");
    if (parts.length !== 2) return { hour: NaN, minute: NaN };
    const [h, m] = parts.map((v) => parseInt(v, 10));
    return { hour: h, minute: m };
  };

  const [loading, setLoading] = useState(false);

  const handleSave = async () => {
    if (!name || !time) {
      Alert.alert("Erreur", "Nom du médicament et heure obligatoires.");
      return;
    }

    const { hour, minute } = parseTime(time);
    if (
      isNaN(hour) ||
      isNaN(minute) ||
      hour < 0 ||
      hour > 23 ||
      minute < 0 ||
      minute > 59
    ) {
      Alert.alert("Erreur", "Format d’heure invalide. Exemple : 08:30");
      return;
    }

    try {
      setLoading(true);
      const meds = await loadMedications();

      const newMed = {
        id: Date.now().toString(),
        name,
        description,
        time: `${hour.toString().padStart(2, "0")}:${minute
          .toString()
          .padStart(2, "0")}`,
        phoneNumber,
        notificationId: null,
        status: "pending",
      };

      const identifier = await scheduleDailyNotification({
        id: newMed.id,
        title: `Prendre : ${name}`,
        body: description || `Heure de prise : ${newMed.time}`,
        hour,
        minute,
      });

      newMed.notificationId = identifier;

      const newList = [...meds, newMed];
      await saveMedications(newList);

      Alert.alert("Succès", "Médicament enregistré avec rappel quotidien.", [
        { text: "OK", onPress: () => navigation.goBack() },
      ]);
    } catch (error) {
      console.error("Error saving medication:", error);
      Alert.alert("Erreur", "Impossible d'enregistrer le médicament : " + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Text style={styles.backText}>{"< Retour"}</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Ajouter un médicament</Text>
          <Text style={styles.headerSubtitle}>
            Renseigne les détails pour recevoir un rappel chaque jour.
          </Text>
        </View>

        <ScrollView
          style={styles.formWrapper}
          contentContainerStyle={{ paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.card}>
            <Text style={styles.label}>Nom du médicament</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex : Doliprane 500mg"
              value={name}
              onChangeText={setName}
            />

            <Text style={styles.label}>Description / posologie</Text>
            <TextInput
              style={[styles.input, styles.inputMultiline]}
              placeholder="Ex : 1 comprimé après le repas du soir"
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={3}
            />

            <Text style={styles.label}>Heure quotidienne</Text>
            <TextInput
              style={styles.input}
              placeholder="HH:MM (24h) ex : 08:30"
              value={time}
              onChangeText={setTime}
            />

            <Text style={styles.label}>Numéro à appeler (optionnel)</Text>
            <TextInput
              style={styles.input}
              placeholder="Ex : 0700000000"
              keyboardType="phone-pad"
              value={phoneNumber}
              onChangeText={setPhoneNumber}
            />
          </View>

          <TouchableOpacity 
            style={[styles.saveButton, loading && { opacity: 0.7 }]} 
            onPress={handleSave}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.saveText}>Enregistrer le rappel</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0f172a" },
  header: {
    paddingTop: 54,
    paddingHorizontal: 20,
    paddingBottom: 18,
  },
  backText: { color: "#38bdf8", fontWeight: "600", marginBottom: 8 },
  headerTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#e5f3ff",
  },
  headerSubtitle: {
    marginTop: 4,
    color: "#9ca3af",
    fontSize: 13,
  },
  formWrapper: {
    flex: 1,
    backgroundColor: "#f9fafb",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    padding: 16,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 6,
    marginTop: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "#f9fafb",
    fontSize: 14,
  },
  inputMultiline: {
    textAlignVertical: "top",
  },
  saveButton: {
    marginTop: 20,
    backgroundColor: "#22c55e",
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: "center",
  },
  saveText: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 16,
  },
});
