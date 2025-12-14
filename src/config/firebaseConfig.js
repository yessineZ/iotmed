import { initializeApp } from 'firebase/app';
import { getDatabase } from 'firebase/database';
// import { getAuth } from 'firebase/auth'; // Uncomment if using Auth

// REPLACE WITH YOUR FIREBASE CONFIGURATION
// You can find this in the Firebase Console setup for your Web App
const firebaseConfig = {
  apiKey: "AIzaSyCBZihevz29zYZcfX5bXQdSkkwfRwLQm4o",
  authDomain: "misty-358e1.firebaseapp.com",
  projectId: "misty-358e1",
  storageBucket: "misty-358e1.firebasestorage.app",
  messagingSenderId: "412885375974",
  appId: "1:412885375974:android:b89c9c5a9941d4e82b9427",
  measurementId: "G-MEASUREMENT_ID", // Optional if not provided
  databaseURL: "https://misty-358e1-default-rtdb.europe-west1.firebasedatabase.app"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const database = getDatabase(app);
// const auth = getAuth(app); 

export { database };