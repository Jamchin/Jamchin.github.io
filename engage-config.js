/* ============================================================================
   VIEWS, LIKES AND COMMENTS — settings. Setup steps: README → "Views, likes and comments".
   Until firebase is filled in, the site looks exactly as it does without these features.
   These values are safe to publish: firestore.rules is what protects the data.
   ============================================================================ */
const ENGAGE = {
  // Paste the firebaseConfig object from Firebase console → Project settings → Your apps.
  firebase: {
    apiKey: "AIzaSyAfYAUJQWTAZdyQBFR6XiuHQLuROc5lo9k",
    authDomain: "website-comments-tracker.firebaseapp.com",
    projectId: "website-comments-tracker",
    appId: "1:286116040693:web:25ccdc63f885a808289abc",
  },
  // Your author ID (README step 7). Comments from this ID get the Author badge.
  authorUid: "vNVVnpAcXzf7rNvNCjQ68DVsAdJ3",
  authorName: "James Qin",
  // Email me when a visitor comments: paste a free Web3Forms access key here
  // (README → "Email when someone comments"). Leave "" for no emails.
  notifyKey: "02ea8592-b389-4fba-a1c2-b4fcac6916b4",
  // Project IDs and titles for comments.html come from config.js → projects (id, title, url).
};
