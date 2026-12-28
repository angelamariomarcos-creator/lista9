importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyBcHKgs-MYcGxniduWAR9T32rueaJGzZ_8",
  authDomain: "lista9-aa89a.firebaseapp.com",
  projectId: "lista9-aa89a",
  storageBucket: "lista9-aa89a.firebasestorage.app",
  messagingSenderId: "922519559675",
  appId: "1:922519559675:web:687d9bf7b906a16850ff5e"
});

// Firebase enseña el aviso y abre la cesta al tocarlo. No hay que mostrarlo
// también aquí, porque saldría duplicado.
firebase.messaging();
