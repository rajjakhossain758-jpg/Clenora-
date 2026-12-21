
// ==================================================
// CLENORA - COMPLETE FIREBASE SCRIPT
// ==================================================

// 1. FIREBASE CONFIGURATION

const firebaseConfig = {
  apiKey: "AIzaSyBLpoYKnPrZEHM-emZyD5oSi6bpYAZA2lc",
  authDomain: "chinthiya-homecare.firebaseapp.com",
  projectId: "chinthiya-homecare",
  storageBucket: "chinthiya-homecare.firebasestorage.app",
  messagingSenderId: "34600036189",
  appId: "1:34600036189:web:2b47944b8c461274f4aab4"
};

if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

const auth = firebase.auth();
const db = firebase.firestore();

const ADMIN_UID = "JF5Ww941KogUn9idDtv6GswbW692";

const BOOKING_STATUSES = [
  "Accepted",
  "On the Way",
  "Completed",
  "Rejected"
];

// ==================================================
// 2. HELPER FUNCTIONS
// ==================================================

function el(id) {
  return document.getElementById(id);
}

function message(element, text, color = "green") {
  if (!element) return;

  element.textContent = text;
  element.style.color = color;
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, function(char) {
    const map = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };

    return map[char];
  });
}

function isAdmin(user) {
  return !!user && user.uid === ADMIN_UID;
}

function bookingCode(id) {
  return "CH" + id;
}

// ==================================================
// 3. HTML ELEMENTS
// ==================================================

const bookingForm = el("bookingForm");
const bookingMessage = el("message");

const customerRegisterForm = el("customerRegisterForm");
const customerLoginForm = el("customerLoginForm");
const customerAuthMessage = el("customerAuthMessage");
const customerLogout = el("customerLogout");

const adminLoginForm = el("adminLoginForm");
const adminDashboard = el("adminDashboard");
const adminLoginSection = document.querySelector(".admin-login");
const loginMessage = el("loginMessage");
const adminLogout = el("logoutButton");
const adminBookings = el("adminBookings");

const trackingForm = el("trackingForm");
const trackingResult = el("trackingResult");

const getLocationButton = el("getLocation");
const locationMessage = el("locationMessage");

const notificationList = el("notificationList");

let customerBookingsList = el("customerBookingsList");
let notificationUnsubscribe = null;

// Create customer booking history area if missing.
if (!customerBookingsList && el("customerAuth")) {
  customerBookingsList = document.createElement("div");
  customerBookingsList.id = "customerBookingsList";

  const heading = document.createElement("h3");
  heading.textContent = "My Bookings";

  customerBookingsList.appendChild(heading);
  el("customerAuth").appendChild(customerBookingsList);
}

// ==================================================
// 4. GPS LOCATION
// ==================================================

let currentLatitude = null;
let currentLongitude = null;
let currentAccuracy = null;

if (getLocationButton) {
  getLocationButton.addEventListener("click", function() {

    if (!navigator.geolocation) {
      message(
        locationMessage,
        "Your browser does not support location.",
        "red"
      );
      return;
    }

    getLocationButton.disabled = true;

    message(locationMessage, "Getting your location...");

    navigator.geolocation.getCurrentPosition(
      function(position) {

        currentLatitude = position.coords.latitude;
        currentLongitude = position.coords.longitude;
        currentAccuracy = position.coords.accuracy;

        message(
          locationMessage,
          "Location captured successfully. Accuracy: " +
          Math.round(currentAccuracy) + " metres."
        );

        getLocationButton.disabled = false;
      },

      function(error) {

        let errorText = "Unable to get location.";

        if (error.code === 1) {
          errorText = "Please allow location permission.";
        } else if (error.code === 2) {
          errorText = "Location unavailable. Try again.";
        } else if (error.code === 3) {
          errorText = "Location request timed out. Try again.";
        }

        message(locationMessage, errorText, "red");
        getLocationButton.disabled = false;
      },

      {
        enableHighAccuracy: true,
        timeout: 30000,
        maximumAge: 0
      }
    );
  });
}

// ==================================================
// 5. CUSTOMER REGISTRATION
// ==================================================

if (customerRegisterForm) {
  customerRegisterForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const name = el("customerName")?.value.trim();
    const email = el("customerEmail")?.value.trim();
    const password = el("customerPassword")?.value;

    if (!name || !email || !password) {
      message(customerAuthMessage, "Please fill all fields.", "red");
      return;
    }

    if (password.length < 6) {
      message(
        customerAuthMessage,
        "Password must be at least 6 characters.",
        "red"
      );
      return;
    }

    try {
      message(customerAuthMessage, "Creating account...");

      const result = await auth.createUserWithEmailAndPassword(
        email,
        password
      );

      await db.collection("customers").doc(result.user.uid).set({
        name: name,
        email: email,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      message(
        customerAuthMessage,
        "Account created successfully!"
      );

      customerRegisterForm.reset();

    } catch (error) {
      console.error("Registration Error:", error);

      message(
        customerAuthMessage,
        "Registration failed: " + error.message,
        "red"
      );
    }
  });
}

// ==================================================
// 6. CUSTOMER LOGIN
// ==================================================

if (customerLoginForm) {
  customerLoginForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const email = el("loginEmail")?.value.trim();
    const password = el("loginPassword")?.value;

    try {
      message(customerAuthMessage, "Logging in...");

      await auth.signInWithEmailAndPassword(email, password);

      message(customerAuthMessage, "Login successful!");

      customerLoginForm.reset();

    } catch (error) {
      console.error("Customer Login Error:", error);

      message(
        customerAuthMessage,
        "Login failed: " + error.message,
        "red"
      );
    }
  });
}

// ==================================================
// 7. CUSTOMER LOGOUT
// ==================================================

if (customerLogout) {
  customerLogout.addEventListener("click", async function() {

    try {
      await auth.signOut();
      message(customerAuthMessage, "Logged out successfully.");

    } catch (error) {
      console.error("Customer Logout Error:", error);
    }
  });
}

// ==================================================
// 8. CUSTOMER BOOKING HISTORY
// ==================================================

async function showCustomerBookings(user) {

  if (!customerBookingsList || !user) return;

  customerBookingsList.innerHTML = "<p>Loading bookings...</p>";

  try {
    const snapshot = await db.collection("bookings")
      .where("customerId", "==", user.uid)
      .get();

    if (snapshot.empty) {
      customerBookingsList.innerHTML =
        "<h3>My Bookings</h3><p>No bookings found.</p>";
      return;
    }

    let html = "<h3>My Bookings</h3>";

    snapshot.forEach(function(doc) {

      const booking = doc.data();

      html += `
        <div class="customer-booking-card">
          <h4>Booking ID: ${escapeHTML(bookingCode(doc.id))}</h4>
          <p>Service: ${escapeHTML(booking.service)}</p>
          <p>Date: ${escapeHTML(booking.date)}</p>
          <p>Status: <strong>${escapeHTML(booking.status)}</strong></p>
        </div>
      `;
    });

    customerBookingsList.innerHTML = html;

  } catch (error) {
    console.error("Booking History Error:", error);

    customerBookingsList.innerHTML =
      "<p>Unable to load booking history.</p>";
  }
}

// ==================================================
// 9. CUSTOMER BOOKING SUBMISSION
// ==================================================

if (bookingForm) {
  bookingForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const user = auth.currentUser;

    if (!user) {
      message(
        bookingMessage,
        "Please login before booking a service.",
        "red"
      );
      return;
    }

    if (isAdmin(user)) {
      message(
        bookingMessage,
        "Admin account cannot create customer bookings.",
        "red"
      );
      return;
    }

    const name = el("name")?.value.trim();
    const phone = el("phone")?.value.trim();
    const address = el("address")?.value.trim();
    const service = el("service")?.value;
    const date = el("date")?.value;

    if (!name || !phone || !address || !service || !date) {
      message(bookingMessage, "Please fill all fields.", "red");
      return;
    }

    const bookingData = {
      customerId: user.uid,
      name: name,
      phone: phone,
      address: address,
      service: service,
      date: date,
      payment: "Cash",
      status: "Pending",
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    // GPS fields are added only when location is available.

    if (
      currentLatitude !== null &&
      currentLongitude !== null
    ) {
      bookingData.latitude = currentLatitude;
      bookingData.longitude = currentLongitude;

      if (typeof currentAccuracy === "number") {
        bookingData.locationAccuracy = currentAccuracy;
      }

      bookingData.mapsUrl =
        "https://www.google.com/maps?q=" +
        currentLatitude + "," + currentLongitude;
    }

    try {
      message(bookingMessage, "Submitting your booking...");

      const docRef = await db.collection("bookings").add(bookingData);

      message(
        bookingMessage,
        "Booking successful! Your Booking ID: " +
        bookingCode(docRef.id)
      );

      bookingForm.reset();

      currentLatitude = null;
      currentLongitude = null;
      currentAccuracy = null;

      message(
        locationMessage,
        "Please share your current location."
      );

      await showCustomerBookings(user);

    } catch (error) {
      console.error("Booking Error:", error);

      message(
        bookingMessage,
        "Booking failed: " + error.message,
        "red"
      );
    }
  });
}

// ==================================================
// 10. ADMIN LOGIN
// ==================================================

if (adminLoginForm) {
  adminLoginForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const email = el("adminUsername")?.value.trim();
    const password = el("adminPassword")?.value;

    try {
      message(loginMessage, "Admin login in progress...");

      const result = await auth.signInWithEmailAndPassword(
        email,
        password
      );

      if (result.user.uid !== ADMIN_UID) {
        await auth.signOut();

        message(
          loginMessage,
          "Access denied. Not an authorized admin.",
          "red"
        );

        return;
      }

      message(loginMessage, "Admin login successful!");

      adminLoginForm.reset();

    } catch (error) {
      console.error("Admin Login Error:", error);

      message(
        loginMessage,
        "Login failed: " + error.message,
        "red"
      );
    }
  });
}

// ==================================================
// 11. ADMIN LOGOUT
// ==================================================

if (adminLogout) {
  adminLogout.addEventListener("click", async function() {

    try {
      await auth.signOut();
      message(loginMessage, "Admin logged out.");

    } catch (error) {
      console.error("Admin Logout Error:", error);
    }
  });
}

// ==================================================
// 12. ADMIN BOOKINGS
// ==================================================

async function showAdminBookings() {

  if (!adminBookings) return;

  if (!isAdmin(auth.currentUser)) {
    adminBookings.innerHTML = "<p>Access denied.</p>";
    return;
  }

  adminBookings.innerHTML = "<p>Loading bookings...</p>";

  try {
    const snapshot = await db.collection("bookings").get();

    if (snapshot.empty) {
      adminBookings.innerHTML = "<p>No bookings found.</p>";
      return;
    }

    let html = "";

    snapshot.forEach(function(doc) {

      const booking = doc.data();
      const id = doc.id;

      const mapLink = booking.mapsUrl
        ? `<p>Location: <a href="${escapeHTML(booking.mapsUrl)}" target="_blank" rel="noopener">View on Google Maps</a></p>`
        : "<p>Location: Not shared</p>";

      const accuracy = typeof booking.locationAccuracy === "number"
        ? `<p>Location accuracy: ${Math.round(booking.locationAccuracy)} metres</p>`
        : "";

      html += `
        <div class="admin-booking-card">

          <h3>Booking ID: ${escapeHTML(bookingCode(id))}</h3>

          <p>Name: ${escapeHTML(booking.name)}</p>
          <p>Phone: ${escapeHTML(booking.phone)}</p>
          <p>Address: ${escapeHTML(booking.address)}</p>
          <p>Service: ${escapeHTML(booking.service)}</p>
          <p>Date: ${escapeHTML(booking.date)}</p>
          <p>Payment: ${escapeHTML(booking.payment)}</p>
          <p>Status: <strong>${escapeHTML(booking.status)}</strong></p>

          ${mapLink}
          ${accuracy}

          <div class="admin-status-buttons">

            ${BOOKING_STATUSES.map(function(status) {
              return `
                <button
                  type="button"
                  class="booking-status-button"
                  data-booking-id="${escapeHTML(id)}"
                  data-status="${escapeHTML(status)}"
                >
                  ${escapeHTML(status)}
                </button>
              `;
            }).join("")}

          </div>
        </div>
      `;
    });

    adminBookings.innerHTML = html;

  } catch (error) {
    console.error("Admin Bookings Error:", error);

    adminBookings.innerHTML =
      "<p>Unable to load bookings: " +
      escapeHTML(error.message) +
      "</p>";
  }
}

// ==================================================
// 13. ADMIN STATUS UPDATE
// ==================================================

if (adminBookings) {
  adminBookings.addEventListener("click", async function(event) {

    const button = event.target.closest(".booking-status-button");

    if (!button) return;

    if (!isAdmin(auth.currentUser)) {
      alert("Access denied.");
      return;
    }

    const id = button.dataset.bookingId;
    const status = button.dataset.status;

    if (!BOOKING_STATUSES.includes(status)) {
      alert("Invalid status.");
      return;
    }

    try {
      button.disabled = true;

      await db.collection("bookings")
        .doc(id)
        .update({
          status: status
        });

      await showAdminBookings();
      await loadAdminAnalytics();

    } catch (error) {
      console.error("Status Update Error:", error);

      alert("Status update failed: " + error.message);
      button.disabled = false;
    }
  });
}

// ==================================================
// 14. BOOKING TRACKING
// ==================================================

if (trackingForm) {
  trackingForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const bookingId = el("trackingBookingId")?.value.trim();

    if (!bookingId || !bookingId.startsWith("CH")) {
      message(trackingResult, "Enter a valid Booking ID.", "red");
      return;
    }

    const docId = bookingId.substring(2);

    if (!docId) {
      message(trackingResult, "Invalid Booking ID.", "red");
      return;
    }

    try {
      trackingResult.innerHTML = "<p>Checking booking...</p>";

      const doc = await db.collection("bookings")
        .doc(docId)
        .get();

      if (!doc.exists) {
        trackingResult.innerHTML = "<p>Booking not found.</p>";
        return;
      }

      const booking = doc.data();
      const user = auth.currentUser;

      if (
        !user ||
        (!isAdmin(user) && booking.customerId !== user.uid)
      ) {
        trackingResult.innerHTML =
          "<p>Please login with the account used for this booking.</p>";
        return;
      }

      const steps = [
        "Pending",
        "Accepted",
        "On the Way",
        "Completed"
      ];

      let progressHTML = "";

      if (booking.status === "Rejected") {
        progressHTML = "<p><strong>Booking Rejected</strong></p>";
      } else {
        progressHTML = "<ol>";

        steps.forEach(function(step) {

          const active =
            steps.indexOf(step) <= steps.indexOf(booking.status);

          progressHTML += `
            <li style="color:${active ? "green" : "gray"}">
              ${escapeHTML(step)} ${active ? "✓" : ""}
            </li>
          `;
        });

        progressHTML += "</ol>";
      }

      trackingResult.innerHTML = `
        <div class="tracking-card">
          <h3>Booking Details</h3>
          <p>Booking ID: ${escapeHTML(bookingId)}</p>
          <p>Service: ${escapeHTML(booking.service)}</p>
          <p>Date: ${escapeHTML(booking.date)}</p>
          <p>Current Status: <strong>${escapeHTML(booking.status)}</strong></p>
          ${progressHTML}
        </div>
      `;

    } catch (error) {
      console.error("Tracking Error:", error);

      trackingResult.innerHTML =
        "<p>Unable to check booking: " +
        escapeHTML(error.message) +
        "</p>";
    }
  });
}

// ==================================================
// 15. CUSTOMER LIVE NOTIFICATIONS
// ==================================================

function stopCustomerNotifications() {
  if (notificationUnsubscribe) {
    notificationUnsubscribe();
    notificationUnsubscribe = null;
  }
}

function startCustomerNotifications(user) {

  stopCustomerNotifications();

  if (!notificationList || !user || isAdmin(user)) return;

  notificationList.innerHTML = "<p>Loading notifications...</p>";

  notificationUnsubscribe = db.collection("bookings")
    .where("customerId", "==", user.uid)
    .onSnapshot(function(snapshot) {

      if (snapshot.empty) {
        notificationList.innerHTML =
          "<p>No booking notifications yet.</p>";
        return;
      }

      let html = "";

      snapshot.forEach(function(doc) {

        const booking = doc.data();

        html += `
          <div class="notification-card">
            <p>Booking: ${escapeHTML(bookingCode(doc.id))}</p>
            <p>Service: ${escapeHTML(booking.service)}</p>
            <p>Status: <strong>${escapeHTML(booking.status)}</strong></p>
          </div>
        `;
      });

      notificationList.innerHTML = html;

    }, function(error) {

      console.error("Notification Error:", error);

      notificationList.innerHTML =
        "<p>Unable to load notifications.</p>";
    });
}

// ==================================================
// 16. ADMIN ANALYTICS - NO FIRESTORE RULE CHANGE
// ==================================================

let analyticsResults = document.getElementById("analyticsResults");
let activeAnalyticsFilter = "All";

// Create result area
if (!analyticsResults && adminDashboard) {
  analyticsResults = document.createElement("div");
  analyticsResults.id = "analyticsResults";
  analyticsResults.style.marginTop = "20px";
  analyticsResults.style.padding = "15px";
  analyticsResults.style.background = "#f5f8f6";
  analyticsResults.style.borderRadius = "12px";
  analyticsResults.style.display = "none";
  adminDashboard.appendChild(analyticsResults);
}

// Make analytics cards clickable
const analyticsOptions = {
  totalBookings: "All",
  pendingBookings: "Pending",
  acceptedBookings: "Accepted",
  onTheWayBookings: "On the Way",
  completedBookings: "Completed",
  rejectedBookings: "Rejected"
};

Object.keys(analyticsOptions).forEach(function(id) {
  const number = el(id);
  if (!number) return;

  const card = number.closest(".analytics-card") || number.parentElement;
  if (!card || card.dataset.analyticsReady === "yes") return;

  card.dataset.analyticsReady = "yes";
  card.style.cursor = "pointer";

  card.addEventListener("click", function() {
    showAnalyticsList(analyticsOptions[id]);
  });
});

// Analytics numbers
async function loadAdminAnalytics() {

  if (!isAdmin(auth.currentUser)) return;

  try {
    const snapshot = await db.collection("bookings").get();

    let total = 0;
    let pending = 0;
    let accepted = 0;
    let onTheWay = 0;
    let completed = 0;
    let rejected = 0;

    snapshot.forEach(function(doc) {
      const status = doc.data().status;
      total++;

      if (status === "Pending") pending++;
      if (status === "Accepted") accepted++;
      if (status === "On the Way") onTheWay++;
      if (status === "Completed") completed++;
      if (status === "Rejected") rejected++;
    });

    if (el("totalBookings")) el("totalBookings").textContent = total;
    if (el("pendingBookings")) el("pendingBookings").textContent = pending;
    if (el("acceptedBookings")) el("acceptedBookings").textContent = accepted;
    if (el("onTheWayBookings")) el("onTheWayBookings").textContent = onTheWay;
    if (el("completedBookings")) el("completedBookings").textContent = completed;
    if (el("rejectedBookings")) el("rejectedBookings").textContent = rejected;

  } catch (error) {
    console.error("Analytics Error:", error);
  }
}

// Show filtered booking list
async function showAnalyticsList(filter) {

  if (!isAdmin(auth.currentUser) || !analyticsResults) return;

  activeAnalyticsFilter = filter;
  analyticsResults.style.display = "block";
  analyticsResults.innerHTML = "<p>Loading bookings...</p>";

  try {
    const snapshot = await db.collection("bookings").get();

    let html = `
      <h3>${escapeHTML(filter)} Bookings</h3>
      <button type="button" id="closeAnalyticsList">Close List</button>
    `;

    let count = 0;

    snapshot.forEach(function(doc) {

      const booking = doc.data();

      if (filter !== "All" && booking.status !== filter) return;

      count++;

      html += `
        <div class="admin-booking-card">
          <h3>Booking ID: ${escapeHTML(bookingCode(doc.id))}</h3>
          <p>Name: ${escapeHTML(booking.name)}</p>
          <p>Phone: ${escapeHTML(booking.phone)}</p>
          <p>Address: ${escapeHTML(booking.address)}</p>
          <p>Service: ${escapeHTML(booking.service)}</p>
          <p>Date: ${escapeHTML(booking.date)}</p>
          <p>Payment: ${escapeHTML(booking.payment)}</p>
          <p>Status: <strong>${escapeHTML(booking.status)}</strong></p>

          <div class="admin-status-buttons">
            ${BOOKING_STATUSES.map(function(status) {
              return `
                <button
                  type="button"
                  class="analytics-status-button"
                  data-booking-id="${escapeHTML(doc.id)}"
                  data-status="${escapeHTML(status)}"
                >${escapeHTML(status)}</button>
              `;
            }).join("")}
          </div>
        </div>
      `;
    });

    if (count === 0) {
      html += "<p>No bookings found.</p>";
    }

    analyticsResults.innerHTML = html;

  } catch (error) {
    console.error("Analytics List Error:", error);
    analyticsResults.innerHTML =
      "<p>Unable to load bookings: " + escapeHTML(error.message) + "</p>";
  }
}

// Close list and update booking status
if (analyticsResults) {

  analyticsResults.addEventListener("click", async function(event) {

    if (event.target.id === "closeAnalyticsList") {
      analyticsResults.style.display = "none";
      return;
    }

    const button = event.target.closest(".analytics-status-button");
    if (!button) return;

    if (!isAdmin(auth.currentUser)) {
      alert("Access denied.");
      return;
    }

    const id = button.dataset.bookingId;
    const status = button.dataset.status;

    if (!BOOKING_STATUSES.includes(status)) return;

    try {
      button.disabled = true;

      await db.collection("bookings").doc(id).update({
        status: status
      });

      await loadAdminAnalytics();
      await showAnalyticsList(activeAnalyticsFilter);
      await showAdminBookings();

    } catch (error) {
      console.error("Status Update Error:", error);
      alert("Status update failed: " + error.message);
      button.disabled = false;
    }
  });
}

// ==================================================
// 17. AUTHENTICATION STATE
// ==================================================

auth.onAuthStateChanged(async function(user) {

  stopCustomerNotifications();

  if (user && isAdmin(user)) {

    // ADMIN LOGGED IN

    if (adminLoginSection) {
      adminLoginSection.style.display = "none";
    }

    if (adminDashboard) {
      adminDashboard.style.display = "block";
    }

    if (customerRegisterForm) {
      customerRegisterForm.style.display = "none";
    }

    if (customerLoginForm) {
      customerLoginForm.style.display = "none";
    }

    if (customerLogout) {
      customerLogout.hidden = true;
    }

    if (customerBookingsList) {
      customerBookingsList.style.display = "none";
    }

    if (bookingForm) {
      bookingForm.style.display = "none";
    }

    await showAdminBookings();
    await loadAdminAnalytics();

    message(loginMessage, "Welcome, Admin!");

  } else if (user) {

    // CUSTOMER LOGGED IN

    if (adminLoginSection) {
      adminLoginSection.style.display = "none";
    }

    if (adminDashboard) {
      adminDashboard.style.display = "none";
    }

    if (customerRegisterForm) {
      customerRegisterForm.style.display = "none";
    }

    if (customerLoginForm) {
      customerLoginForm.style.display = "none";
    }

    if (customerLogout) {
      customerLogout.hidden = false;
    }

    if (customerBookingsList) {
      customerBookingsList.style.display = "block";
    }

    if (bookingForm) {
      bookingForm.style.display = "";
    }

    if (customerAuthMessage) {
      message(customerAuthMessage, "You are logged in.");
    }

    await showCustomerBookings(user);
    startCustomerNotifications(user);

  } else {

    // LOGGED OUT

    if (adminLoginSection) {
      adminLoginSection.style.display = "";
    }

    if (adminDashboard) {
      adminDashboard.style.display = "none";
    }

    if (customerRegisterForm) {
      customerRegisterForm.style.display = "";
    }

    if (customerLoginForm) {
      customerLoginForm.style.display = "";
    }

    if (customerLogout) {
      customerLogout.hidden = true;
    }

    if (customerBookingsList) {
      customerBookingsList.style.display = "none";
    }

    if (bookingForm) {
      bookingForm.style.display = "";
    }

    if (notificationList) {
      notificationList.innerHTML =
        "<p>Please login to see notifications.</p>";
    }

    if (customerAuthMessage) {
      message(customerAuthMessage, "");
    }
  }
});

// ==================================================
// 18. SCRIPT READY
// ==================================================

console.log("Clenora Firebase Script Loaded Successfully.");
