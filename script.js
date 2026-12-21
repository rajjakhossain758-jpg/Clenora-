
// =====================================
// CLENORA - FIREBASE SETUP
// =====================================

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


// =====================================
// HTML ELEMENTS
// =====================================

const bookingForm = document.getElementById("bookingForm");
const bookingMessage = document.getElementById("message");

const customerRegisterForm =
  document.getElementById("customerRegisterForm");

const customerLoginForm =
  document.getElementById("customerLoginForm");

const customerAuthMessage =
  document.getElementById("customerAuthMessage");

const customerLogout =
  document.getElementById("customerLogout");

const loginForm =
  document.getElementById("adminLoginForm");

const dashboard =
  document.getElementById("adminDashboard");

const loginSection =
  document.querySelector(".admin-login");

const adminLogout =
  document.getElementById("logoutButton");

const adminBookings =
  document.getElementById("adminBookings");


// =====================================
// GPS LOCATION SYSTEM
// =====================================

let currentLatitude = null;
let currentLongitude = null;
let currentAccuracy = null;

const getLocationButton =
  document.getElementById("getLocation");

const locationMessage =
  document.getElementById("locationMessage");

if (getLocationButton && locationMessage) {

  getLocationButton.addEventListener("click", function() {

    if (!navigator.geolocation) {
      locationMessage.textContent =
        "GPS is not supported by your browser.";
      return;
    }

    if (!window.isSecureContext) {
      locationMessage.textContent =
        "Please open the secure HTTPS website.";
      return;
    }

    getLocationButton.disabled = true;

    currentLatitude = null;
    currentLongitude = null;
    currentAccuracy = null;

    locationMessage.textContent =
      "Finding your location... Please wait.";

    let bestPosition = null;
    let watchId = null;
    let timer = null;
    let finished = false;

    function finishLocation() {

      if (finished) return;

      finished = true;

      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
      }

      if (timer !== null) {
        clearTimeout(timer);
      }

      getLocationButton.disabled = false;

      if (!bestPosition) {
        locationMessage.textContent =
          "Location not found. Please try again.";
        return;
      }

      currentLatitude =
        bestPosition.coords.latitude;

      currentLongitude =
        bestPosition.coords.longitude;

      currentAccuracy =
        bestPosition.coords.accuracy;

      locationMessage.textContent =
        "Location captured! Accuracy: approximately " +
        Math.round(currentAccuracy) + " meters.";

    }

    watchId = navigator.geolocation.watchPosition(

      function(position) {

        if (
          !bestPosition ||
          position.coords.accuracy <
          bestPosition.coords.accuracy
        ) {
          bestPosition = position;
        }

        locationMessage.textContent =
          "Improving GPS accuracy... " +
          Math.round(position.coords.accuracy) +
          " meters.";

        if (position.coords.accuracy <= 25) {
          finishLocation();
        }

      },

      function(error) {

        console.error("GPS Error:", error);
        finishLocation();

      },

      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 30000
      }

    );

    timer = setTimeout(function() {
      finishLocation();
    }, 30000);

  });

}


// =====================================
// CUSTOMER REGISTRATION
// =====================================

customerRegisterForm.addEventListener("submit", async function(e) {

  e.preventDefault();

  const name =
    document.getElementById("customerName").value.trim();

  const email =
    document.getElementById("customerEmail").value.trim();

  const password =
    document.getElementById("customerPassword").value;

  try {

    const result =
      await auth.createUserWithEmailAndPassword(email, password);

    await db.collection("customers")
      .doc(result.user.uid)
      .set({
        name: name,
        email: email,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

    customerAuthMessage.textContent =
      "Account created successfully!";

    customerRegisterForm.reset();

  } catch (error) {

    console.error(error);
    customerAuthMessage.textContent = error.message;

  }

});


// =====================================
// CUSTOMER LOGIN
// =====================================

customerLoginForm.addEventListener("submit", async function(e) {

  e.preventDefault();

  const email =
    document.getElementById("loginEmail").value.trim();

  const password =
    document.getElementById("loginPassword").value;

  try {

    await auth.signInWithEmailAndPassword(email, password);

    customerAuthMessage.textContent = "Login successful!";

    customerLoginForm.reset();

  } catch (error) {

    console.error(error);
    customerAuthMessage.textContent = error.message;

  }

});


// =====================================
// CUSTOMER LOGOUT
// =====================================

customerLogout.addEventListener("click", async function() {

  try {
    await auth.signOut();
  } catch (error) {
    console.error(error);
  }

});


// =====================================
// CUSTOMER BOOKING HISTORY AREA
// =====================================

let customerBookingsList =
  document.getElementById("customerBookingsList");

if (!customerBookingsList) {

  customerBookingsList = document.createElement("div");

  customerBookingsList.id = "customerBookingsList";
  customerBookingsList.style.marginTop = "20px";

  document.getElementById("customerAuth").appendChild(
    customerBookingsList
  );

}


// =====================================
// CUSTOMER BOOKING HISTORY
// =====================================

async function showCustomerBookings(user) {

  customerBookingsList.textContent =
    "Loading your bookings...";

  try {

    const snapshot = await db.collection("bookings")
      .where("customerId", "==", user.uid)
      .get();

    customerBookingsList.innerHTML = "";

    const heading = document.createElement("h3");
    heading.textContent = "My Bookings";

    customerBookingsList.appendChild(heading);

    if (snapshot.empty) {

      customerBookingsList.textContent =
        "You have no bookings yet.";

      return;

    }

    const bookings = [];

    snapshot.forEach(doc => {

      bookings.push({
        id: doc.id,
        ...doc.data()
      });

    });

    bookings.reverse();

    bookings.forEach(booking => {

      const card = document.createElement("div");
      card.className = "booking-card";

      const details = document.createElement("p");

      details.textContent =
        "Booking ID: CH" + booking.id +
        " | Service: " + booking.service +
        " | Date: " + booking.date +
        " | Status: " + booking.status;

      card.appendChild(details);
      customerBookingsList.appendChild(card);

    });

  } catch (error) {

    console.error(error);

    customerBookingsList.textContent =
      "Unable to load your bookings.";

  }

}

// =====================================
// CUSTOMER BOOKING
// =====================================

bookingForm.addEventListener("submit", async function(event) {

  event.preventDefault();

  const user = auth.currentUser;

  if (!user || user.uid === ADMIN_UID) {
    bookingMessage.textContent =
      "Please login with your customer account first.";
    return;
  }

  const booking = {
    customerId: user.uid,
    name: document.getElementById("name").value.trim(),
    phone: document.getElementById("phone").value.trim(),
    address: document.getElementById("address").value.trim(),
    service: document.getElementById("service").value,
    date: document.getElementById("date").value,
    payment: "Cash",
    status: "Pending",
    createdAt: firebase.firestore.FieldValue.serverTimestamp()
  };

  // Add GPS fields only when location is captured
  if (
    currentLatitude !== null &&
    currentLongitude !== null
  ) {
    booking.latitude = currentLatitude;
    booking.longitude = currentLongitude;
    booking.locationAccuracy = currentAccuracy;

    booking.mapsUrl =
      "https://www.google.com/maps?q=" +
      currentLatitude + "," + currentLongitude;
  }

  try {

    const result = await db.collection("bookings").add(booking);

    bookingMessage.textContent =
      "Booking Successful! Your Booking ID: CH" + result.id;

    bookingForm.reset();

    currentLatitude = null;
    currentLongitude = null;
    currentAccuracy = null;

    if (locationMessage) {
      locationMessage.textContent =
        "Please share your current location.";
    }

    await showCustomerBookings(user);

  } catch (error) {

    console.error("BOOKING ERROR:", error.code, error.message);

    bookingMessage.textContent =
      "Booking failed: " + error.message;

  }

});


// =====================================
// ADMIN SHOW BOOKINGS
// =====================================

async function showAdminBookings() {

  if (
    !auth.currentUser ||
    auth.currentUser.uid !== ADMIN_UID
  ) {
    return;
  }

  adminBookings.textContent = "Loading bookings...";

  try {

    const snapshot =
      await db.collection("bookings").get();

    adminBookings.innerHTML = "";

    if (snapshot.empty) {

      adminBookings.textContent =
        "No bookings found.";

      return;

    }

    snapshot.forEach(doc => {

      const booking = doc.data();

      const card = document.createElement("div");
      card.className = "booking-card";

      const details = document.createElement("p");

      details.textContent =
        "Booking ID: CH" + doc.id +
        " | Name: " + booking.name +
        " | Phone: " + booking.phone +
        " | Address: " + booking.address +
        " | Service: " + booking.service +
        " | Date: " + booking.date +
        " | Payment: " + booking.payment +
        " | Status: " + booking.status;

      card.appendChild(details);

      // CUSTOMER LOCATION MAP

      if (
        booking.mapsUrl &&
        typeof booking.mapsUrl === "string"
      ) {

        const mapLink = document.createElement("a");

        mapLink.href = booking.mapsUrl;
        mapLink.textContent =
          "📍 View Customer Location";

        mapLink.target = "_blank";
        mapLink.rel = "noopener noreferrer";

        card.appendChild(mapLink);

        const accuracyText = document.createElement("p");

        if (typeof booking.accuracy === "number") {
          accuracyText.textContent =
            "GPS Accuracy: approximately " +
            Math.round(booking.accuracy) + " meters.";
        }

        card.appendChild(accuracyText);

      } else {

        const noLocation = document.createElement("p");

        noLocation.textContent =
          "Customer location not shared.";

        card.appendChild(noLocation);

      }

      const label = document.createElement("p");

      label.textContent =
        "Update Booking Status:";

      card.appendChild(label);

      BOOKING_STATUSES.forEach(status => {

        const button = document.createElement("button");

        button.textContent = status;
        button.disabled = booking.status === status;

        button.addEventListener("click", async function() {

          button.disabled = true;

          try {

            await doc.ref.update({
              status: status
            });

            await showAdminBookings();
            await loadAdminAnalytics();

          } catch (error) {

            console.error(error);

            alert("Could not update booking.");

            button.disabled = false;

          }

        });

        card.appendChild(button);

      });

      adminBookings.appendChild(card);

    });

  } catch (error) {

    console.error(error);

    adminBookings.textContent =
      "Could not load bookings.";

  }

}


// =====================================
// ADMIN LOGIN
// =====================================

loginForm.addEventListener("submit", async function(event) {

  event.preventDefault();

  const email =
    document.getElementById("adminUsername").value.trim();

  const password =
    document.getElementById("adminPassword").value;

  const message =
    document.getElementById("loginMessage");

  try {

    const result =
      await auth.signInWithEmailAndPassword(email, password);

    if (result.user.uid !== ADMIN_UID) {

      await auth.signOut();

      message.textContent = "Access denied.";

      return;

    }

    message.textContent = "";

  } catch (error) {

    console.error(error);

    message.textContent = "Invalid Admin Login.";

  }

});


// =====================================
// ADMIN LOGOUT
// =====================================

adminLogout.addEventListener("click", async function() {

  try {

    await auth.signOut();

    document.getElementById("adminPassword").value = "";

  } catch (error) {

    console.error(error);

  }

});


// =====================================
// AUTHENTICATION STATE
// =====================================

auth.onAuthStateChanged(async function(user) {

  if (user && user.uid === ADMIN_UID) {

    loginSection.style.display = "none";
    dashboard.style.display = "block";

    customerRegisterForm.style.display = "none";
    customerLoginForm.style.display = "none";

    customerLogout.hidden = true;

    customerBookingsList.innerHTML = "";

    await showAdminBookings();
    await loadAdminAnalytics();

  } else if (user) {

    loginSection.style.display = "block";
    dashboard.style.display = "none";

    customerRegisterForm.style.display = "none";
    customerLoginForm.style.display = "none";

    customerLogout.hidden = false;

    customerAuthMessage.textContent =
      "Welcome! You are logged in.";

    await showCustomerBookings(user);

  } else {

    loginSection.style.display = "block";
    dashboard.style.display = "none";

    customerRegisterForm.style.display = "flex";
    customerLoginForm.style.display = "flex";

    customerLogout.hidden = true;

    customerBookingsList.innerHTML = "";

    customerAuthMessage.textContent = "";

  }

});


// =====================================
// CUSTOMER BOOKING TRACKING
// =====================================

const trackingForm =
  document.getElementById("trackingForm");

trackingForm.addEventListener("submit", async function(event) {

  event.preventDefault();

  const bookingId =
    document.getElementById("trackingBookingId")
      .value.trim();

  const result =
    document.getElementById("trackingResult");

  const user = auth.currentUser;

  if (!user) {

    result.textContent =
      "Please login before tracking your booking.";

    return;

  }

  if (!bookingId.startsWith("CH")) {

    result.textContent = "Invalid Booking ID.";

    return;

  }

  const docId = bookingId.substring(2);

  result.textContent = "Checking booking...";

  try {

    const booking = await db.collection("bookings")
      .doc(docId)
      .get();

    if (!booking.exists) {

      result.textContent =
        "Booking not found or access denied.";

      return;

    }

    const data = booking.data();

    // Only the booking owner or admin can see its status.

    if (
      user.uid !== ADMIN_UID &&
      data.customerId !== user.uid
    ) {

      result.textContent =
        "Booking not found or access denied.";

      return;

    }

    const status = data.status;

    result.innerHTML = "";

    const heading = document.createElement("h3");

    heading.textContent =
      "Booking Status: " + status;

    result.appendChild(heading);

    if (status === "Rejected") {

      const rejected = document.createElement("div");

      rejected.className = "progress-step rejected";
      rejected.textContent = "Booking Rejected";

      result.appendChild(rejected);

      return;

    }

    const steps = [
      "Pending",
      "Accepted",
      "On the Way",
      "Completed"
    ];

    const currentIndex = steps.indexOf(status);

    if (currentIndex === -1) {

      result.textContent = "Unknown booking status.";

      return;

    }

    const tracker = document.createElement("div");

    tracker.className = "progress-tracker";

    steps.forEach((step, index) => {

      const item = document.createElement("div");

      item.className = "progress-step";

      if (index < currentIndex) {
        item.classList.add("completed");
      } else if (index === currentIndex) {
        item.classList.add("current");
      }

      item.textContent =
        (index < currentIndex ? "✓ " : "") + step;

      tracker.appendChild(item);

    });

    result.appendChild(tracker);

  } catch (error) {

    console.error(error);

    result.textContent =
      "Booking not found or access denied. Please check your login and Booking ID.";

  }

});


// =====================================
// LIVE CUSTOMER NOTIFICATIONS
// =====================================

let notificationUnsubscribe = null;
let firstNotificationSnapshot = true;

function startCustomerNotifications(user) {

  const notificationList =
    document.getElementById("notificationList");

  if (!notificationList) return;

  if (notificationUnsubscribe) {
    notificationUnsubscribe();
  }

  firstNotificationSnapshot = true;

  notificationList.innerHTML =
    "<p>No new notifications.</p>";

  notificationUnsubscribe = db.collection("bookings")
    .where("customerId", "==", user.uid)
    .onSnapshot(snapshot => {

      if (firstNotificationSnapshot) {

        firstNotificationSnapshot = false;

        return;

      }

      snapshot.docChanges().forEach(change => {

        if (change.type !== "modified") return;

        const booking = change.doc.data();

        const notification = document.createElement("div");

        notification.className = "notification-item";

        notification.textContent =
          "Booking CH" + change.doc.id +
          " status updated to: " + booking.status;

        notificationList.prepend(notification);

      });

    }, error => {

      console.error("Notification error:", error);

      notificationList.textContent =
        "Unable to load notifications.";

    });

}


// STOP NOTIFICATIONS ON LOGOUT

auth.onAuthStateChanged(function(user) {

  if (!user || user.uid === ADMIN_UID) {

    if (notificationUnsubscribe) {

      notificationUnsubscribe();

      notificationUnsubscribe = null;

    }

  } else {

    startCustomerNotifications(user);

  }

});


// =====================================
// ADMIN ANALYTICS
// =====================================

async function loadAdminAnalytics() {

  if (
    !auth.currentUser ||
    auth.currentUser.uid !== ADMIN_UID
  ) {
    return;
  }

  try {

    const bookingsSnapshot =
      await db.collection("bookings").get();

    const customersSnapshot =
      await db.collection("customers").get();

    let total = 0;
    let pending = 0;
    let accepted = 0;
    let completed = 0;
    let rejected = 0;

    bookingsSnapshot.forEach(doc => {

      total++;

      const status = doc.data().status;

      if (status === "Pending") pending++;
      if (status === "Accepted") accepted++;
      if (status === "Completed") completed++;
      if (status === "Rejected") rejected++;

    });

    document.getElementById("totalBookings").textContent = total;

    document.getElementById("pendingBookings").textContent =
      pending;

    document.getElementById("acceptedBookings").textContent =
      accepted;

    document.getElementById("completedBookings").textContent =
      completed;

    document.getElementById("rejectedBookings").textContent =
      rejected;

    document.getElementById("totalCustomers").textContent =
      customersSnapshot.size;

  } catch (error) {

    console.error("Analytics Error:", error);

    alert("Unable to load Analytics.");

  }

}
