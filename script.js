// ============ UTILS & TABS =============
document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".tab-trigger").forEach((t) => {
    t.addEventListener("click", () => {
      const tabName = t.getAttribute("data-tab");
      t.parentElement.querySelectorAll(".tab-trigger").forEach((btn) => btn.classList.remove("active"));
      t.parentElement.parentElement.querySelectorAll(".tab-content").forEach((c) => c.classList.remove("active"));
      t.classList.add("active");
      document.getElementById(tabName + "-tab").classList.add("active");
    });
  });

  // Sidebar navigation functionality
  document.querySelectorAll(".sidebar-item").forEach((item) => {
    item.addEventListener("click", function() {
      document.querySelectorAll(".sidebar-item").forEach(i => i.classList.remove("active"));
      this.classList.add("active");
      document.querySelectorAll("main .page").forEach(page => page.classList.remove("active"));
      if (this.dataset.section === "dashboard") {
        const userType = localStorage.getItem("userType");
        showPage(userType === "teacher" ? "teacher-dashboard" : "student-dashboard");
      } else {
        showPage(this.dataset.section);
      }
    });
  });

  // Restore dark mode preference
  if (localStorage.getItem("darkMode") === "true") {
    document.body.classList.add("dark-mode");
    document.getElementById("dark-mode-toggle") && (document.getElementById("dark-mode-toggle").checked = true);
  }

  // Theme toggle button
  document.getElementById("toggle-dark").onclick = toggleDarkMode;
  document.getElementById("dark-mode-toggle") && (document.getElementById("dark-mode-toggle").onchange = toggleDarkMode);

  // Exports for student dashboard
  const btn = document.getElementById("export-btn");
  if (btn) btn.onclick = () => exportAttendanceCSV(studentData?.id, attendanceHistory);

  // Teacher Export buttons for today's data
  document.getElementById("export-section-csv-btn")?.addEventListener("click", () => {
    const sectionId = document.getElementById("section-dropdown").value;
    const todayData = getSectionAttendanceForToday(sectionId);
    exportAttendanceCSV(`Section-${sectionId}-Today`, todayData);
  });

  document.getElementById("export-section-pdf-btn")?.addEventListener("click", () => {
    const sectionId = document.getElementById("section-dropdown").value;
    const todayData = getSectionAttendanceForToday(sectionId);
    exportAttendancePDF(`Section-${sectionId}-Today`, todayData);
  });

  initializeTeacherData();
});

// ============ LOGIN/LOGOUT ==============
function handleLogin(userType) {
  localStorage.setItem("userType", userType);
  if (userType === "teacher") showPage("teacher-dashboard");
  else showPage("student-dashboard");
  if (userType === "student") {
    initializeStudentData();
    setupStudentTabs();
  } else if (userType === "teacher") {
    initializeTeacherData();
  }
}
document.getElementById("teacher-form").addEventListener("submit", (e) => {
  e.preventDefault();
  handleLogin("teacher");
});
document.getElementById("student-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const studentId = document.getElementById("student-id").value || "231FA04001";
  localStorage.setItem("studentId", studentId);
  handleLogin("student");
});
function logout() {
  localStorage.removeItem("userType");
  localStorage.removeItem("studentId");
  showPage("login-page");
}

// ============= BASIC PAGE HANDLER ===========
function showPage(pageId) {
  document.querySelectorAll(".page").forEach((p) => p.classList.remove("active"));
  document.getElementById(pageId).classList.add("active");
}

// ============== STUDENT DASHBOARD LOGIC ===============
let studentData = null, attendanceHistory = [];
const attendanceData = student_initializeAttendanceData();

function student_initializeAttendanceData() {
  const data = {};
  for (let i = 1; i <= 19; i++) {
    const students = [];
    for (let j = 1; j <= 70; j++) {
      let idNum = String(j).padStart(3, "0");
      students.push({ id: `231FA04${idNum}`, name: `Student ${idNum}` });
    }
    data[i] = { id: i, name: `Section ${i}`, students };
  }
  return data;
}

function student_generateStudentHistory(studentId, days) {
  const storedHistory = localStorage.getItem(`attendanceHistory_${studentId}`);
  if (storedHistory) {
    return JSON.parse(storedHistory).map((r) => ({ date: new Date(r.date), status: r.status }));
  }
  const history = [];
  for (let i = 0; i < days; i++) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    history.push({ date, status: Math.random() > 0.7 ? "absent" : "present" });
  }
  localStorage.setItem(`attendanceHistory_${studentId}`, JSON.stringify(history));
  return history;
}

function student_calculateAttendanceStats(history) {
  const total = history.length;
  const present = history.filter((r) => r.status === "present").length;
  const absent = total - present;
  const rate = total > 0 ? ((present / total) * 100).toFixed(2) : 0;
  return { rate, present, absent, total };
}

// ============== STUDENT INITIALIZE ===========
function initializeStudentData() {
  const studentId = localStorage.getItem("studentId") || "231FA04001";
  let found = null;
  Object.values(attendanceData).forEach((section) => {
    const s = section.students.find((st) => st.id === studentId);
    if (s) found = { id: s.id, name: s.name, section: section.name, sectionId: section.id };
  });
  if (found) {
    studentData = found;
    attendanceHistory = student_generateStudentHistory(studentId, 30);
    const stats = student_calculateAttendanceStats(attendanceHistory);
    document.getElementById("welcome-text").textContent = `Welcome back, ${studentData.name}`;
    document.getElementById("student-id-display").textContent = studentData.id;
    document.getElementById("student-section").textContent = studentData.section;
    document.getElementById("info-student-name").textContent = studentData.name;
    document.getElementById("attendance-rate").textContent = `${stats.rate}%`;
    document.getElementById("days-present").textContent = stats.present;
    document.getElementById("days-absent").textContent = stats.absent;
    document.getElementById("total-days").textContent = stats.total;
    renderRecentAttendance();
    renderCalendar(attendanceHistory);
    renderAnalyticsChart(attendanceHistory);
    renderNotifications(studentData.id);
  }
}

function renderRecentAttendance() {
  const container = document.getElementById("recent-attendance");
  if (!container) return;
  container.innerHTML = "";
  const recent = attendanceHistory.slice(0, 5);
  recent.forEach((r) => {
    const div = document.createElement("div");
    div.className = `attendance-item ${r.status}`;
    div.innerHTML = `<span class="attendance-dot ${r.status}"></span>
      <span>${r.date.toLocaleDateString()}</span>
      <span class="stat">${r.status == "present" ? "Present" : "Absent"}</span>`;
    container.appendChild(div);
  });
}

// ========== CALENDAR GRID ==========
function renderCalendar(history) {
  const grid = document.getElementById("calendar-grid");
  if (!grid) return;
  grid.innerHTML = "";
  // Show last 30 days in calendar-like grid
  for (let i = history.length - 1; i >= 0; i--) {
    let rec = history[i];
    const div = document.createElement("div");
    div.className = `calendar-day ${rec.status}`;
    div.title = `${rec.date.toLocaleDateString()}: ${rec.status}`;
    div.textContent = rec.date.getDate();
    grid.appendChild(div);
  }
}

// ========== EXPORT CSV ==========
function exportAttendanceCSV(fileName, data) {
  if (!data || data.length === 0) {
    alert("No data to export!");
    return;
  }
  // CSV headers
  const headers = "Student ID,Student Name,Date,Status\n";
  // CSV data
  const csvData = data.map(row => `${row.id},"${row.name}",${row.date.toLocaleDateString()},${row.status}`).join('\n');
  const csv = headers + csvData;
  const blob = new Blob([csv], {type: 'text/csv'});
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `Attendance_${fileName}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// ========== EXPORT PDF ==========
function exportAttendancePDF(fileName, data) {
  if (!data || data.length === 0) {
    alert("No data to export!");
    return;
  }
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  doc.text(`Attendance Report for ${fileName}`, 14, 20);

  const tableData = data.map(row => [
    row.id,
    row.name,
    row.date.toLocaleDateString(),
    row.status.charAt(0).toUpperCase() + row.status.slice(1)
  ]);
  
  doc.autoTable({
    head: [['Student ID', 'Student Name', 'Date', 'Status']],
    body: tableData,
    startY: 30
  });

  doc.save(`Attendance_${fileName}.pdf`);
}

// ============= ANALYTICS ==============
function renderAnalyticsChart(history) {
  if (!document.getElementById("trendChart")) return;
  let ctx = document.getElementById("trendChart").getContext("2d");
  let days = history.slice().reverse().map((h, i) => h.date.toLocaleDateString());
  let statuses = history.slice().reverse().map(h => h.status === "present" ? 1 : 0);
  // Destroy previous chart
  if (window.trendChartObj) window.trendChartObj.destroy();
  window.trendChartObj = new Chart(ctx, {
    type: 'line',
    data: {
      labels: days,
      datasets: [{
        label: 'Present (1) / Absent (0)',
        data: statuses,
        fill: true,
        backgroundColor: 'rgba(44,202,89,0.1)',
        borderColor: '#2563eb',
        tension: 0.2
      }]
    },
    options: {
      scales: {
        y: { min: 0, max: 1, ticks: { stepSize: 1 } }
      },
      plugins: {
        legend: { display: false }
      }
    }
  });
}
// ================ TEACHER DASHBOARD ================
function initializeTeacherData() {
  const dropdown = document.getElementById("section-dropdown");
  if (!dropdown) return;
  dropdown.innerHTML = "";
  Object.values(attendanceData).forEach(section => {
    const opt = document.createElement("option");
    opt.value = section.id;
    opt.textContent = section.name;
    dropdown.appendChild(opt);
  });
  dropdown.onchange = function() { renderStudentList(this.value); };
  renderStudentList(dropdown.value);
}

// Helper to prepare a summary object for today
function getTeacherSummary() {
  const summary = {};
  const today = new Date().toISOString().split('T')[0];
  Object.values(attendanceData).forEach(section => {
    let present = 0, absent = 0;
    section.students.forEach(st => {
      const history = student_generateStudentHistory(st.id, 1);
      const status = history[0].status;
      if (status === "present") present++;
      else absent++;
    });
    summary[today] = summary[today] || { present: 0, absent: 0, total: 0 };
    summary[today].present += present;
    summary[today].absent += absent;
    summary[today].total += section.students.length;
  });
  return summary;
}

// New: Render teacher dashboard summary
function renderTeacherDashboard(summary) {
  if (!summary) return;
  const today = new Date().toISOString().split('T')[0];
  const todaySummary = summary[today] || { present: 0, absent: 0, total: studentData.length };
  const container = document.getElementById("teacher-dashboard-summary");
  if (!container) return;
  container.innerHTML = `
    <div class="teacher-summary-card bg-white rounded-lg shadow p-4 text-center">
      <h3 class="text-lg font-semibold">Today's Summary</h3>
      <div class="flex justify-around items-center mt-4">
        <div>
          <p class="text-3xl font-bold text-green-600">${todaySummary.present}</p>
          <p class="text-sm text-gray-500">Present</p>
        </div>
        <div>
          <p class="text-3xl font-bold text-red-600">${todaySummary.absent}</p>
          <p class="text-sm text-gray-500">Absent</p>
        </div>
      </div>
    </div>
  `;
}

// Updated renderStudentList to also update the dashboard summary
function renderStudentList(sectionId) {
  const list = document.getElementById("student-list");
  const summary = document.getElementById("teacher-attendance-summary");
  list.innerHTML = "";
  summary.innerHTML = "";
  const section = attendanceData[sectionId];
  if (!section) return;

  let present = 0, absent = 0;
  const todayAttendance = getSectionAttendanceForToday(sectionId);
  todayAttendance.forEach(st => {
    if (st.status === "present") present++;
    else absent++;
    const li = document.createElement("li");
    li.className = `student-item ${st.status}`;
    li.innerHTML = `<span>${st.name} (${st.id})</span>
      <span>${st.status == "present" ? "Present" : "Absent"}</span>
      <button class="mark-btn present" onclick="markAttendance('${st.id}', 'present', this)">+Present</button>
      <button class="mark-btn absent" onclick="markAttendance('${st.id}', 'absent', this)">+Absent</button>
      <button class="notify-btn" onclick="sendNotification('${st.id}','Your recent attendance needs attention.')">Notify</button>`;
    list.appendChild(li);
  });

  summary.innerHTML = `
    <div class="teacher-summary-card">Class ${section.name}</div>
    <div class="teacher-summary-card">Present Today: ${present}</div>
    <div class="teacher-summary-card">Absent Today: ${absent}</div>
  `;

  // **Render overall teacher summary**
  const teacherSummary = getTeacherSummary();
  renderTeacherDashboard(teacherSummary);
}


function getSectionAttendanceForToday(sectionId) {
  const section = attendanceData[sectionId];
  if (!section) return [];
  const todayDate = new Date().toLocaleDateString();
  const todayAttendance = [];
  section.students.forEach(st => {
    const history = student_generateStudentHistory(st.id, 1);
    const lastDay = history[0];
    todayAttendance.push({
      id: st.id,
      name: st.name,
      date: lastDay.date,
      status: lastDay.status
    });
  });
  return todayAttendance;
}

function renderStudentList(sectionId) {
  const list = document.getElementById("student-list");
  const summary = document.getElementById("teacher-attendance-summary");
  list.innerHTML = "";
  summary.innerHTML = "";
  const section = attendanceData[sectionId];
  // Gather stats
  let present = 0, absent = 0;
  const todayAttendance = getSectionAttendanceForToday(sectionId);
  todayAttendance.forEach(st => {
    if (st.status === "present") present++;
    else absent++;
    const li = document.createElement("li");
    li.className = `student-item ${st.status}`;
    li.innerHTML = `<span>${st.name} (${st.id})</span>
      <span>${st.status == "present" ? "Present" : "Absent"}</span>
      <button class="mark-btn present" onclick="markAttendance('${st.id}', 'present', this)">+Present</button>
      <button class="mark-btn absent" onclick="markAttendance('${st.id}', 'absent', this)">+Absent</button>
      <button class="notify-btn" onclick="sendNotification('${st.id}','Your recent attendance needs attention.')">Notify</button>`;
    list.appendChild(li);
  });
  summary.innerHTML = `
    <div class="teacher-summary-card">Class ${section.name}</div>
    <div class="teacher-summary-card">Present Today: ${present}</div>
    <div class="teacher-summary-card">Absent Today: ${absent}</div>
  `;
}
function markAttendance(studentId, status, el) {
  let history = student_generateStudentHistory(studentId, 30);
  history[0].status = status;
  localStorage.setItem(`attendanceHistory_${studentId}`, JSON.stringify(history));
  renderStudentList(document.getElementById("section-dropdown").value);
}

// ============== NOTIFICATIONS ==============
function sendNotification(toStudentId, message) {
  let notifications = JSON.parse(localStorage.getItem(`notifications_${toStudentId}`) || "[]");
  notifications.push({ message, date: new Date(), read: false });
  localStorage.setItem(`notifications_${toStudentId}`, JSON.stringify(notifications));
  alert("Notification sent!");
  renderNotifications(toStudentId);
}
function renderNotifications(studentId) {
  const list = document.getElementById("notification-list");
  if (!list) return;
  let notifications = JSON.parse(localStorage.getItem(`notifications_${studentId}`) || "[]");
  list.innerHTML = "";
  notifications.reverse().forEach((n, i) => {
    const li = document.createElement("li");
    li.className = "notification-item";
    li.innerHTML = `<span>${n.message}</span><span class="notification-date">${new Date(n.date).toLocaleString()}</span>`;
    list.appendChild(li);
  });
}

// ============== SETTINGS ===============
function toggleDarkMode() {
  document.body.classList.toggle("dark-mode");
  const enabled = document.body.classList.contains("dark-mode");
  localStorage.setItem("darkMode", enabled);
  let dmToggle = document.getElementById("dark-mode-toggle");
  if (dmToggle) dmToggle.checked = enabled;
}

function setupStudentTabs() {
  // For demo: nothing extra needed, but you can add more here.
}