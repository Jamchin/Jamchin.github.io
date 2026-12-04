/* ============================================================================
   VIEWS, LIKES AND COMMENTS — settings. Setup steps: README → "Views, likes and comments".
   Until firebase is filled in, the site looks exactly as it does without these features.
   These values are safe to publish: firestore.rules is what protects the data.
   ============================================================================ */
const ENGAGE = {
  // Paste the firebaseConfig object from Firebase console → Project settings → Your apps.
  firebase: {
    apiKey: "",
    authDomain: "",
    projectId: "",
    appId: "",
  },
  // Your author ID (README step 7). Comments from this ID get the Author badge.
  authorUid: "",
  authorName: "James Qin",
  // Project IDs and titles for comments.html come from config.js → projects (id, title, url).
};
