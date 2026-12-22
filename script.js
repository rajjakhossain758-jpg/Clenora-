
/* =================================================
   CLENORA - COMPLETE FIREBASE SCRIPT
   Compatible with existing Firestore Rules
================================================= */

// 1. FIREBASE CONFIG

const firebaseConfig = {
  apiKey: "AIzaSyBLpoYKnPrZEHM-emZyD5oSi6bpYAZA2lc",
  authDomain: "chinthiya-homecare.firebaseapp.com",
  projectId: "chinthiya-homecare",
  storageBucket: "chinthiya-homecare.firebasestorage.app",
  messagingSenderId: "34600036189",
  appId: "1:34600036189:web:2b47944b8c461274f4aab4"
};

// 2. ADMIN UID

const ADMIN_UID = "JF5Ww941KogUn9idDtv6GswbW692";

const STATUSES = [
  "Accepted",
  "On the Way",
  "Completed",
  "Rejected"
];

// 3. FIREBASE INITIALIZATION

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

// 4. MESSAGE HELPER

function message(id, text, success = false) {
  let box = $(id);

  if (!box) {
    const parent = id === "bookingMessage"
      ? $("bookingForm")
      : null;

    if (!parent) return;

    box = document.createElement("p");
    box.id = id;
    parent.appendChild(box);
  }

  box.textContent = text;
  box.style.color = success ? "#16845c" : "#d93025";
}

// 5. HTML ESCAPE

function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

// 6. CUSTOMER REGISTRATION

const registerForm = $("customerRegisterForm");

if (registerForm) {
  registerForm.addEventListener("submit", async event => {
    event.preventDefault();

    const name = $("customerName")?.value.trim();
    const email = $("customerEmail")?.value.trim();
    const password = $("customerPassword")?.value;

    if (!name || !email || !password) {
      alert("Please fill all fields.");
      return;
    }

    try {
      const result = await auth.createUserWithEmailAndPassword(
        email,
        password
      );

      await db.collection("customers")
        .doc(result.user.uid)
        .set({
          name: name,
          email: result.user.email,
          createdAt: serverTimestamp()
        });

      await result.user.updateProfile({
        displayName: name
      });

      registerForm.reset();
      alert("Account created successfully!");

    } catch (error) {
      console.error(error);
      alert("Registration failed: " + error.message);
    }
  });
}

// 7. CUSTOMER LOGIN

const customerLoginForm = $("customerLoginForm");

if (customerLoginForm) {
  customerLoginForm.addEventListener("submit", async event => {
    event.preventDefault();

    const email = $("loginEmail")?.value.trim();
    const password = $("loginPassword")?.value;

    try {
      await auth.signInWithEmailAndPassword(email, password);
      customerLoginForm.reset();
      alert("Login successful!");

    } catch (error) {
      alert("Login failed: " + error.message);
    }
  });
}

// 8. CUSTOMER LOGOUT

if ($("customerLogout")) {
  $("customerLogout").addEventListener("click", async () => {
    try {
      await auth.signOut();
    } catch (error) {
      alert(error.message);
    }
  });
}

// 9. BOOKING SUBMISSION

const bookingForm = $("bookingForm");

if (bookingForm) {
  bookingForm.addEventListener("submit", async event => {
    event.preventDefault();

    const user = auth.currentUser;

    if (!user) {
      message("bookingMessage", "Please login before booking.");
      return;
    }

    const name = bookingForm.elements.namedItem("name")?.value.trim();
    const phone = bookingForm.elements.namedItem("phone")?.value.trim();
    const address = bookingForm.elements.namedItem("address")?.value.trim();
    const service = bookingForm.elements.namedItem("service")?.value;
    const date = bookingForm.elements.namedItem("date")?.value;

    if (!name || !phone || !address || !service || !date) {
      message("bookingMessage", "Please fill all booking fields.");
      return;
    }

    try {
      const bookingId = "CH" + Date.now();

      await db.collection("bookings").doc(bookingId).set({
        customerId: user.uid,
        name,
        phone,
        address,
        service,
        date,
        payment: "Cash",
        status: "Pending",
        createdAt: serverTimestamp()
      });

      message(
        "bookingMessage",
        "Booking successful! Your ID: " + bookingId,
        true
      );

      bookingForm.reset();

    } catch (error) {
      console.error(error);
      message("bookingMessage", "Booking failed: " + error.message);
    }
  });
}

// 10. CUSTOMER BOOKING HISTORY

function loadCustomerBookings(user) {
  const parent = $("customerAuth");
  if (!parent) return;

  let list = $("customerBookingsList");

  if (!list) {
    list = document.createElement("div");
    list.id = "customerBookingsList";
    parent.appendChild(list);
  }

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
      console.error("Customer bookings:", error);
      list.textContent = "Unable to load bookings.";
    });
}

// 11. CUSTOMER NOTIFICATIONS

function loadNotifications(user) {
  const list = $("notificationList");
  if (!list) return;

  if (notificationListener) notificationListener();

  notificationListener = db.collection("bookings")
    .where("customerId", "==", user.uid)
    .onSnapshot(snapshot => {

      list.innerHTML = "";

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

// 12. ADMIN LOGIN

const adminLoginForm = $("adminLoginForm");

if (adminLoginForm) {
  adminLoginForm.addEventListener("submit", async event => {
    event.preventDefault();

    const email = $("adminUsername")?.value.trim();
    const password = $("adminPassword")?.value;

    try {
      const result = await auth.signInWithEmailAndPassword(
        email,
        password
      );

      if (result.user.uid !== ADMIN_UID) {
        await auth.signOut();
        alert("Access denied. Admin only.");
        return;
      }

      adminLoginForm.reset();
      alert("Admin login successful!");

    } catch (error) {
      alert("Admin login failed: " + error.message);
    }
  });
}

// 13. ADMIN LOGOUT

if ($("logoutButton")) {
  $("logoutButton").addEventListener("click", async () => {
    try {
      await auth.signOut();
    } catch (error) {
      alert(error.message);
    }
  });
}

// 14. ADMIN DASHBOARD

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
          <button
            type="button"
            onclick="updateBookingStatus('${safe(booking.id)}','${status}')"
            ${booking.status === status ? "disabled" : ""}
          >${status}</button>
        `).join("");

        list.innerHTML += `
          <div class="booking-card">
            <h3>${safe(booking.service)}</h3>
            <p><strong>ID:</strong> ${safe(booking.id)}</p>
            <p><strong>Name:</strong> ${safe(booking.name)}</p>
            <p><strong>Phone:</strong> ${safe(booking.phone)}</p>
            <p><strong>Address:</strong> ${safe(booking.address)}</p>
            <p><strong>Date:</strong> ${safe(booking.date)}</p>
            <p><strong>Payment:</strong> ${safe(booking.payment)}</p>
            <p><strong>Status:</strong> ${safe(booking.status)}</p>
            <div class="booking-actions">${buttons}</div>
          </div>
        `;
      });

    }, error => {
      console.error("Admin dashboard:", error);
      list.textContent = "Unable to load bookings: " + error.message;
    });
}

// 15. UPDATE BOOKING STATUS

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
    await db.collection("bookings")
      .doc(bookingId)
      .update({ status });

    alert("Booking status updated: " + status);

  } catch (error) {
    console.error(error);
    alert("Update failed: " + error.message);
  }
};

// 16. ANALYTICS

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

// 17. TOTAL CUSTOMERS

async function loadTotalCustomers() {
  if (!auth.currentUser || auth.currentUser.uid !== ADMIN_UID) return;

  try {
    const snapshot = await db.collection("customers").get();

    if ($("totalCustomers")) {
      $("totalCustomers").textContent = snapshot.size;
    }

  } catch (error) {
    console.error("Total customers:", error);

    if ($("totalCustomers")) {
      $("totalCustomers").textContent = "—";
    }
  }
}

// 18. BOOKING TRACKING

const trackingForm = $("trackingForm");

if (trackingForm) {
  trackingForm.addEventListener("submit", async event => {
    event.preventDefault();

    const id = $("trackingBookingId")?.value.trim();
    const result = $("trackingResult");

    if (!id || !result) return;

    result.textContent = "Checking...";

    try {
      const doc = await db.collection("bookings").doc(id).get();

      if (!doc.exists) {
        result.textContent = "Booking not found.";
        return;
      }

      const booking = doc.data();
      const user = auth.currentUser;

      if (
        !user ||
        (user.uid !== ADMIN_UID && booking.customerId !== user.uid)
      ) {
        result.textContent = "Please login with the booking account.";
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
}

// 19. AUTH STATE

auth.onAuthStateChanged(async user => {

  const isAdmin = user && user.uid === ADMIN_UID;
  const isCustomer = user && !isAdmin;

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

  const adminSection = adminLoginForm
    ? adminLoginForm.closest(".admin-login-container")
    : null;

  if (isAdmin) {

    if (adminSection) adminSection.style.display = "none";
    if ($("adminDashboard")) $("adminDashboard").style.display = "block";

    if ($("customerRegisterForm")) {
      $("customerRegisterForm").style.display = "none";
    }

    if ($("customerLoginForm")) {
      $("customerLoginForm").style.display = "none";
    }

    if ($("customerLogout")) {
      $("customerLogout").hidden = true;
      $("customerLogout").style.display = "none";
    }

    loadAdminBookings();
    loadTotalCustomers();

  } else if (isCustomer) {

    if (adminSection) adminSection.style.display = "none";
    if ($("adminDashboard")) $("adminDashboard").style.display = "none";

    if ($("customerRegisterForm")) {
      $("customerRegisterForm").style.display = "none";
    }

    if ($("customerLoginForm")) {
      $("customerLoginForm").style.display = "none";
    }

    if ($("customerLogout")) {
      $("customerLogout").hidden = false;
      $("customerLogout").style.display = "block";
    }

    loadCustomerBookings(user);
    loadNotifications(user);

  } else {

    if (adminSection) adminSection.style.display = "";
    if ($("adminDashboard")) $("adminDashboard").style.display = "none";

    if ($("customerRegisterForm")) {
      $("customerRegisterForm").style.display = "";
    }

    if ($("customerLoginForm")) {
      $("customerLoginForm").style.display = "";
    }

    if ($("customerLogout")) {
      $("customerLogout").hidden = true;
      $("customerLogout").style.display = "none";
    }
  }
});

// 20. SERVICE SELECTION

window.selectService = function(name) {
  const select = $("service");

  if (select) select.value = name;

  $("booking")?.scrollIntoView({
    behavior: "smooth"
  });
};

// 21. SERVICE SEARCH

window.searchServices = function() {
  const value = $("serviceSearch")?.value.toLowerCase().trim();

  document.querySelectorAll(".service-card").forEach(card => {
    card.style.display =
      !value || card.textContent.toLowerCase().includes(value)
        ? ""
        : "none";
  });
};

console.log("Clenora Firebase loaded successfully.");
