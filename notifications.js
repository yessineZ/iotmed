// notifications.js
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function requestNotificationPermission() {
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== "granted") {
    alert(
      "Les notifications sont nécessaires pour les rappels de médicaments."
    );
    return false;
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("medication", {
      name: "Rappels de médicaments",
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  return true;
}

// Calcule la prochaine date (aujourd’hui ou demain) pour hour:minute
function getNextTriggerDate(hour, minute) {
  const now = new Date();
  const trigger = new Date(now.getTime());

  trigger.setHours(hour, minute, 0, 0);
  // si l'heure est déjà passée, on décale au lendemain
  if (trigger.getTime() <= now.getTime()) {
    trigger.setDate(trigger.getDate() + 1);
  }
  return trigger;
}

// Programme UNE notification à la prochaine occurrence
export async function scheduleDailyNotification({
  id,
  title,
  body,
  hour,
  minute,
}) {
  const date = getNextTriggerDate(hour, minute);

  const identifier = await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      data: { medicationId: id, hour, minute },
      sound: "default",
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date, // Date JS correcte, dans le futur
    },
  });

  console.log("SCHEDULED FOR", date.toString(), "ID:", identifier);
  return identifier;
}

export async function cancelNotification(identifier) {
  if (!identifier) return;
  await Notifications.cancelScheduledNotificationAsync(identifier);
}
