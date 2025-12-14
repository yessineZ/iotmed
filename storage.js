import AsyncStorage from "@react-native-async-storage/async-storage";
import { ref, set, get, child } from "firebase/database";
import { database } from "./src/config/firebaseConfig";
const USER_ID_KEY = "@userId";


async function getUserId() {
  try {
    let userId = await AsyncStorage.getItem(USER_ID_KEY);
    if (!userId) {
      userId = 'user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
      await AsyncStorage.setItem(USER_ID_KEY, userId);
    }
    return userId;
  } catch (e) {
    console.error("Error getting user ID", e);
    return "guest_user"; 
  }
}

export async function loadMedications() {
  try {
    const userId = await getUserId();
    const dbPath = `users/${userId}/medications`;
    
    const dbRef = ref(database);
    const snapshot = await get(child(dbRef, dbPath));

    if (snapshot.exists()) {
      const data = snapshot.val();
      if (Array.isArray(data)) {
        return data.filter(item => item !== null);
      } else if (typeof data === 'object') {
        return Object.values(data);
      }
    }
    
    // Return empty array if no data found in Firebase
    return [];
  } catch (error) {
    console.error("Error loading medications from Firebase:", error);
    return [];
  }
}

// Save medications DIRECTLY to Firebase
export async function saveMedications(meds) {
  try {
    const userId = await getUserId();
    const dbPath = `users/${userId}/medications`;
    
    // Overwrite the list in Firebase
    await set(ref(database, dbPath), meds);
  } catch (error) {
    console.error("Error saving medications to Firebase:", error);
    throw error;
  }
}
