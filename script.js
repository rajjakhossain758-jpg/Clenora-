
/* ==========================================
   CLENORA - FIREBASE BOOKING SYSTEM
========================================== */

const firebaseConfig = {
  apiKey: "AIzaSyBLpoYKnPrZEHM-emZyD5oSi6bpYAZA2lc",
  authDomain: "chinthiya-homecare.firebaseapp.com",
  projectId: "chinthiya-homecare",
  storageBucket: "chinthiya-homecare.firebasestorage.app",
  messagingSenderId: "34600036189",
  appId: "1:34600036189:web:2b47944b8c461274f4aab4"
};

const ADMIN_UID = "JF5Ww941KogUn9idDtv6GswbW692";

const STATUSES = [
  "Accepted",
  "On the Way",
  "Completed",
  "Rejected"
];

if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

const auth = firebase.auth();
const db = firebase.firestore();
const serverTimestamp = firebase.firestore.FieldValue.serverTimestamp;

const $ = id => document.getElementById(id);

let bookingListener = null;
let customerListener = null;
let notificationListener = null;
let currentLocationLink = "";

/* MESSAGE */

function message(id, text, success = false) {
  const box = $(id);
  if (!box) return;

  box.textContent = text;
  box.style.color = success ? "#16845c" : "#d93025";
}

/* HTML SAFETY */

function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

/* DATE MINIMUM */

if ($("date")) {
  const today = new Date();
  const localDate = new Date(
    today.getTime() - today.getTimezoneOffset() * 60000
  ).toISOString().split("T")[0];

  $("date").min = localDate;
}

/* SERVICE PROPERTY DETAILS */

$("service")?.addEventListener("change", () => {
  const service = $("service").value;
  const show = service === "Home Cleaning" ||
               service === "Deep Cleaning";

  $("propertyDetails").classList.toggle("hidden", !show);

  $("propertyType").required = show;
  $("propertySize").required = show;

  if (!show) {
    $("propertyType").value = "";
    $("propertySize").value = "";
  }
});

/* SERVICE SELECTION */

window.selectService = function(name) {
  $("service").value = name;
  $("service").dispatchEvent(new Event("change"));

  $("booking").scrollIntoView({
    behavior: "smooth"
  });
};

/* SERVICE SEARCH */

window.searchServices = function() {
  const value = $("serviceSearch").value.toLowerCase().trim();

  document.querySelectorAll(".service-card").forEach(card => {
    card.style.display =
      !value || card.textContent.toLowerCase().includes(value)
        ? ""
        : "none";
  });

  $("services").scrollIntoView({ behavior: "smooth" });
};

/* CUSTOMER REGISTRATION */

$("customerRegisterForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const name = $("customerName").value.trim();
  const email = $("customerEmail").value.trim();
  const password = $("customerPassword").value;

  if (!name || !email || password.length < 6) {
    alert("Please enter valid details. Password must be at least 6 characters.");
    return;
  }

  try {
    const result = await auth.createUserWithEmailAndPassword(
      email,
      password
    );

    await result.user.updateProfile({ displayName: name });

    await db.collection("customers").doc(result.user.uid).set({
      name,
      email: result.user.email,
      createdAt: serverTimestamp()
    });

    $("customerRegisterForm").reset();
    alert("Account created successfully!");

  } catch (error) {
    console.error(error);
    alert("Registration failed: " + error.message);
  }
});

/* CUSTOMER LOGIN */

$("customerLoginForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  try {
    await auth.signInWithEmailAndPassword(
      $("loginEmail").value.trim(),
      $("loginPassword").value
    );

    $("customerLoginForm").reset();
    alert("Login successful!");

  } catch (error) {
    alert("Login failed: " + error.message);
  }
});

/* CUSTOMER LOGOUT */

$("customerLogout")?.addEventListener("click", async () => {
  try {
    await auth.signOut();
  } catch (error) {
    alert(error.message);
  }
});

/* GPS LOCATION */

$("locationButton")?.addEventListener("click", () => {
  const output = $("locationMessage");

  if (!navigator.geolocation) {
    output.textContent = "Location is not supported by this browser.";
    return;
  }

  output.textContent = "Getting your location...";

  navigator.geolocation.getCurrentPosition(
    position => {
      const latitude = position.coords.latitude;
      const longitude = position.coords.longitude;

      currentLocationLink =
        `https://www.google.com/maps?q=${latitude},${longitude}`;

      output.textContent = "Location added successfully.";
    },
    error => {
      console.error(error);
      output.textContent =
        "Could not get location. Please allow location permission or enter your address manually.";
    },
    { enableHighAccuracy: true, timeout: 15000 }
  );
});

/* BOOKING SUBMISSION */

$("bookingForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const user = auth.currentUser;

  if (!user) {
    message("bookingMessage", "Please login before booking.");
    $("customerAccount").scrollIntoView({ behavior: "smooth" });
    return;
  }

  const name = $("name").value.trim();
  const phone = $("phone").value.trim();
  let address = $("address").value.trim();
  let service = $("service").value;
  const date = $("date").value;
  const time = $("preferredTime").value;

  if (!name || !phone || !address || !service || !date || !time) {
    message("bookingMessage", "Please fill all required fields.");
    return;
  }

  if (service === "Home Cleaning" || service === "Deep Cleaning") {
    const propertyType = $("propertyType").value;
    const propertySize = $("propertySize").value;

    if (!propertyType || !propertySize) {
      message("bookingMessage", "Please select property condition and size.");
      return;
    }

    service += ` - ${propertyType} - ${propertySize}`;
  }

  if (currentLocationLink) {
    address += " | Google Maps Location: " + currentLocationLink;
  }

  try {
    const bookingId = "CH" + Date.now();

    await db.collection("bookings").doc(bookingId).set({
      customerId: user.uid,
      name,
      phone,
      address,
      service,
      date: date + " | " + time,
      payment: "Cash",
      status: "Pending",
      createdAt: serverTimestamp()
    });

    message(
      "bookingMessage",
      "Booking successful! Your Booking ID: " + bookingId,
      true
    );

    $("bookingForm").reset();
    $("propertyDetails").classList.add("hidden");
    $("propertyType").required = false;
    $("propertySize").required = false;
    $("locationMessage").textContent = "";
    currentLocationLink = "";

  } catch (error) {
    console.error(error);
    message("bookingMessage", "Booking failed: " + error.message);
  }
});

/* CUSTOMER BOOKING HISTORY */

function loadCustomerBookings(user) {
  const list = $("customerBookings");
  if (!list) return;

  if (customerListener) customerListener();

  customerListener = db.collection("bookings")
    .where("customerId", "==", user.uid)
    .onSnapshot(snapshot => {

      const bookings = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      bookings.sort((a, b) =>
        (b.createdAt?.toMillis?.() || 0) -
        (a.createdAt?.toMillis?.() || 0)
      );

      list.innerHTML = "<h3>My Bookings</h3>";

      if (!bookings.length) {
        list.innerHTML += "<p>No bookings yet.</p>";
        return;
      }

      bookings.forEach(booking => {
        list.innerHTML += `
          <div class="booking-card">
            <p><strong>ID:</strong> ${safe(booking.id)}</p>
            <p><strong>Service:</strong> ${safe(booking.service)}</p>
            <p><strong>Date:</strong> ${safe(booking.date)}</p>
            <p><strong>Status:</strong> ${safe(booking.status)}</p>
            <p><strong>Payment:</strong> ${safe(booking.payment)}</p>
          </div>
        `;
      });

    }, error => {
      console.error(error);
      list.textContent = "Unable to load bookings: " + error.message;
    });
}

/* CUSTOMER NOTIFICATIONS */

function loadNotifications(user) {
  const list = $("notificationList");
  if (!list) return;

  if (notificationListener) notificationListener();

  notificationListener = db.collection("bookings")
    .where("customerId", "==", user.uid)
    .onSnapshot(snapshot => {

      list.innerHTML = "<h3>Notifications</h3>";

      snapshot.docChanges().forEach(change => {
        if (change.type === "modified") {
          const booking = change.doc.data();

          const item = document.createElement("p");
          item.textContent =
            "Booking " + change.doc.id +
            " updated: " + booking.status;

          list.appendChild(item);
        }
      });

    }, error => console.error(error));
}

/* ADMIN LOGIN */

$("adminLoginForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  try {
    const result = await auth.signInWithEmailAndPassword(
      $("adminUsername").value.trim(),
      $("adminPassword").value
    );

    if (result.user.uid !== ADMIN_UID) {
      await auth.signOut();
      alert("Access denied. Admin only.");
      return;
    }

    $("adminLoginForm").reset();
    alert("Admin login successful!");

  } catch (error) {
    alert("Admin login failed: " + error.message);
  }
});

/* ADMIN LOGOUT */

$("logoutButton")?.addEventListener("click", async () => {
  try {
    await auth.signOut();
  } catch (error) {
    alert(error.message);
  }
});

/* ADMIN DASHBOARD */

function loadAdminBookings() {
  const list = $("adminBookings");
  if (!list) return;

  if (bookingListener) bookingListener();

  bookingListener = db.collection("bookings")
    .onSnapshot(snapshot => {

      const bookings = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      bookings.sort((a, b) =>
        (b.createdAt?.toMillis?.() || 0) -
        (a.createdAt?.toMillis?.() || 0)
      );

      updateAnalytics(bookings);
      list.innerHTML = "";

      if (!bookings.length) {
        list.innerHTML = "<p>No bookings found.</p>";
        return;
      }

      bookings.forEach(booking => {
        const buttons = STATUSES.map(status => `
          <button type="button"
            onclick="updateBookingStatus('${safe(booking.id)}','${status}')"
            ${booking.status === status ? "disabled" : ""}>
            ${status}
          </button>
        `).join("");

        list.innerHTML += `
          <div class="booking-card">
            <h3>${safe(booking.service)}</h3>
            <p><strong>ID:</strong> ${safe(booking.id)}</p>
            <p><strong>Name:</strong> ${safe(booking.name)}</p>
            <p><strong>Phone:</strong> ${safe(booking.phone)}</p>
            <p><strong>Address:</strong> ${safe(booking.address)}</p>
            <p><strong>Date & Time:</strong> ${safe(booking.date)}</p>
            <p><strong>Payment:</strong> ${safe(booking.payment)}</p>
            <p><strong>Status:</strong> ${safe(booking.status)}</p>
            <div class="booking-actions">${buttons}</div>
          </div>
        `;
      });

    }, error => {
      console.error(error);
      list.textContent = "Unable to load bookings: " + error.message;
    });
}

/* UPDATE STATUS */

window.updateBookingStatus = async function(bookingId, status) {
  if (!auth.currentUser || auth.currentUser.uid !== ADMIN_UID) {
    alert("Admin access required.");
    return;
  }

  if (!STATUSES.includes(status)) {
    alert("Invalid status.");
    return;
  }

  try {
    await db.collection("bookings").doc(bookingId).update({
      status
    });

    alert("Booking status updated: " + status);

  } catch (error) {
    console.error(error);
    alert("Update failed: " + error.message);
  }
};

/* ANALYTICS */

function updateAnalytics(bookings) {
  const count = status =>
    bookings.filter(item => item.status === status).length;

  const values = {
    totalBookings: bookings.length,
    pendingBookings: count("Pending"),
    acceptedBookings: count("Accepted"),
    onTheWayBookings: count("On the Way"),
    completedBookings: count("Completed"),
    rejectedBookings: count("Rejected")
  };

  Object.entries(values).forEach(([id, value]) => {
    if ($(id)) $(id).textContent = value;
  });
}

/* TOTAL CUSTOMERS */

async function loadTotalCustomers() {
  if (!auth.currentUser || auth.currentUser.uid !== ADMIN_UID) return;

  try {
    const snapshot = await db.collection("customers").get();

    if ($("totalCustomers")) {
      $("totalCustomers").textContent = snapshot.size;
    }

  } catch (error) {
    console.error(error);
    if ($("totalCustomers")) $("totalCustomers").textContent = "—";
  }
}

/* BOOKING TRACKING */

$("trackingForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const id = $("trackingBookingId").value.trim();
  const result = $("trackingResult");
  const user = auth.currentUser;

  result.textContent = "Checking...";

  if (!user) {
    result.textContent = "Please login first.";
    return;
  }

  try {
    const doc = await db.collection("bookings").doc(id).get();

    if (!doc.exists) {
      result.textContent = "Booking not found.";
      return;
    }

    const booking = doc.data();

    if (user.uid !== ADMIN_UID && booking.customerId !== user.uid) {
      result.textContent = "This booking does not belong to your account.";
      return;
    }

    result.innerHTML = `
      <div class="booking-card">
        <p><strong>ID:</strong> ${safe(doc.id)}</p>
        <p><strong>Service:</strong> ${safe(booking.service)}</p>
        <p><strong>Date:</strong> ${safe(booking.date)}</p>
        <p><strong>Status:</strong> ${safe(booking.status)}</p>
      </div>
    `;

  } catch (error) {
    result.textContent = "Tracking failed: " + error.message;
  }
});

/* AUTH STATE */

auth.onAuthStateChanged(async user => {

  const isAdmin = !!user && user.uid === ADMIN_UID;
  const isCustomer = !!user && !isAdmin;

  if (bookingListener) {
    bookingListener();
    bookingListener = null;
  }

  if (customerListener) {
    customerListener();
    customerListener = null;
  }

  if (notificationListener) {
    notificationListener();
    notificationListener = null;
  }

  const adminSection = $("adminLoginForm")?.closest(".admin-login-container");

  if (isAdmin) {
    if (adminSection) adminSection.classList.add("hidden");
    $("adminDashboard")?.classList.remove("hidden");

    $("customerRegisterForm")?.classList.add("hidden");
    $("customerLoginForm")?.classList.add("hidden");
    $("customerLogout")?.classList.add("hidden");

    loadAdminBookings();
    loadTotalCustomers();

  } else if (isCustomer) {
    if (adminSection) adminSection.classList.add("hidden");
    $("adminDashboard")?.classList.add("hidden");

    $("customerRegisterForm")?.classList.add("hidden");
    $("customerLoginForm")?.classList.add("hidden");
    $("customerLogout")?.classList.remove("hidden");

    $("customerStatus").textContent =
      "Logged in as " + (user.displayName || user.email);

    loadCustomerBookings(user);
    loadNotifications(user);

  } else {
    if (adminSection) adminSection.classList.remove("hidden");
    $("adminDashboard")?.classList.add("hidden");

    $("customerRegisterForm")?.classList.remove("hidden");
    $("customerLoginForm")?.classList.remove("hidden");
    $("customerLogout")?.classList.add("hidden");

    $("customerStatus").textContent = "Please login to book a service.";
  }
});

console.log("Clenora Firebase loaded successfully.");
