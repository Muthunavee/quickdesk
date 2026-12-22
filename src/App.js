import { useEffect, useMemo, useState } from "react";
import "./App.css";

const API_BASE =
  "https://quickdesk-951657247.development.catalystserverless.com/server/quickdesk-function";

const LOGIN_URL =
  "https://quickdesk-951657247.development.catalystserverless.com/__catalyst/auth/login";

const INITIAL_FORM = {
  title: "",
  customer_name: "",
  email: "",
  category: "",
  priority_status: "",
  description: ""
};

// ==========================================
// API REQUEST WITH CATALYST AUTHENTICATION
// ==========================================

async function apiRequest(endpoint, options = {}) {
  if (!window.catalyst?.auth) {
    throw new Error("Catalyst Authentication SDK is not loaded.");
  }

  let tokenResponse;

  try {
    tokenResponse =
      await window.catalyst.auth.generateAuthToken();
  } catch (error) {
    console.error("Token generation error:", error);
    throw new Error("Unable to generate authentication token. Please sign in again.");
  }

  const token = tokenResponse?.access_token;

  if (!token) {
    throw new Error("Authentication token is missing. Please sign in again.");
  }

  let response;

  try {
    response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers: {
        ...options.headers,
        Authorization: token,
        "Content-Type": "application/json"
      }
    });
  } catch (error) {
    throw new Error("Unable to connect to QuickDesk backend.");
  }

  const text = await response.text();

  let result;

  try {
    result = JSON.parse(text);
  } catch {
    throw new Error(`Invalid backend response. HTTP ${response.status}`);
  }

  if (response.status === 401) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  if (!response.ok || !result.success) {
    throw new Error(result.message || "API request failed.");
  }

  return result;
}

// ==========================================
// LOGIN SCREEN
// ==========================================

function LoginScreen({ message }) {
  const handleLogin = () => {
    window.location.href = LOGIN_URL;
  };

  return (
    <div className="login-page">
      <div className="login-card">

        <div className="login-logo">Q</div>

        <h1>QuickDesk</h1>

        <p className="login-subtitle">
          Smart Support Ticket Management System
        </p>

        <div className="login-divider"></div>

        <h2>Welcome Back!</h2>

        <p>
          Sign in to access your QuickDesk workspace.
        </p>

        {message && (
          <div className="notification error">
            {message}
          </div>
        )}

        <button
          className="primary-btn login-btn"
          onClick={handleLogin}
        >
          Sign In with QuickDesk
        </button>

        <span className="login-footer">
          Secure authentication powered by Zoho Catalyst
        </span>

      </div>
    </div>
  );
}

// ==========================================
// MAIN APPLICATION
// ==========================================

function App() {

  const [user, setUser] = useState(null);

  const [authLoading, setAuthLoading] = useState(true);
  const [authMessage, setAuthMessage] = useState("");

  const [tickets, setTickets] = useState([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState(INITIAL_FORM);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");

  const [notification, setNotification] = useState(null);

  // ========================================
  // AUTHENTICATION CHECK
  // ========================================

  useEffect(() => {

    let active = true;

    const checkAuthentication = async () => {

      try {

        if (!window.catalyst?.auth) {
          throw new Error(
            "Catalyst SDK is not loaded. Check your index.html scripts."
          );
        }

        let authResult = null;

        try {
          authResult =
            await window.catalyst.auth.isUserAuthenticated();
        } catch (error) {
          console.log("User is not logged in:", error);
        }

        if (!authResult?.content) {
          if (active) {
            setUser(null);
          }

          return;
        }

        // Verify the authenticated user on the backend.
        const result = await apiRequest("/auth/me");

        if (active) {
          setUser(result.data);
          setAuthMessage("");
        }

      } catch (error) {

        console.error("Authentication check:", error);

        if (active) {
          setUser(null);
          setAuthMessage(error.message);
        }

      } finally {

        if (active) {
          setAuthLoading(false);
        }
      }
    };

    checkAuthentication();

    return () => {
      active = false;
    };

  }, []);

  // ========================================
  // NOTIFICATION
  // ========================================

  const showNotification = (message, type = "success") => {

    setNotification({ message, type });

    setTimeout(() => {
      setNotification(null);
    }, 3500);

  };

  // ========================================
  // LOAD TICKETS
  // ========================================

  const loadTickets = async () => {

    try {

      setLoading(true);

      const result = await apiRequest("/tickets");

      setTickets(result.data || []);

    } catch (error) {

      console.error("Load Tickets:", error);

      showNotification(error.message, "error");

    } finally {

      setLoading(false);

    }
  };

  useEffect(() => {

    if (user) {
      loadTickets();
    }

  }, [user]);

  // ========================================
  // LOGOUT
  // ========================================

  const handleLogout = async () => {

    try {

      await window.catalyst.auth.signOut(
        window.location.origin
      );

    } catch (error) {

      console.error("Logout error:", error);

      showNotification(
        "Unable to sign out. Please try again.",
        "error"
      );

    }
  };

  // ========================================
  // FORM INPUT
  // ========================================

  const handleChange = (event) => {

    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value
    }));

  };

  // ========================================
  // CREATE TICKET
  // ========================================

  const createTicket = async (event) => {

    event.preventDefault();

    try {

      setSubmitting(true);

      const result = await apiRequest("/tickets", {
        method: "POST",
        body: JSON.stringify(form)
      });

      setForm(INITIAL_FORM);

      showNotification(
        result.message || "Support ticket created successfully!"
      );

      await loadTickets();

    } catch (error) {

      console.error("Create Ticket:", error);

      showNotification(error.message, "error");

    } finally {

      setSubmitting(false);

    }
  };

  // ========================================
  // UPDATE TICKET
  // ========================================

  const updateTicket = async (id, status) => {

    try {

      await apiRequest(`/tickets/${id}`, {
        method: "PUT",
        body: JSON.stringify({ status })
      });

      showNotification("Ticket status updated successfully!");

      await loadTickets();

    } catch (error) {

      console.error("Update Ticket:", error);

      showNotification(error.message, "error");

    }
  };

  // ========================================
  // DELETE TICKET
  // ========================================

  const deleteTicket = async (id) => {

    const confirmed = window.confirm(
      "Are you sure you want to delete this support ticket?"
    );

    if (!confirmed) return;

    try {

      const result = await apiRequest(`/tickets/${id}`, {
        method: "DELETE"
      });

      showNotification(
        result.message || "Ticket deleted successfully!"
      );

      await loadTickets();

    } catch (error) {

      console.error("Delete Ticket:", error);

      showNotification(error.message, "error");

    }
  };

  // ========================================
  // FILTER TICKETS
  // ========================================

  const filteredTickets = useMemo(() => {

    return tickets.filter((ticket) => {

      const searchText = search.toLowerCase();

      const matchesSearch = [
        ticket.TITLE,
        ticket.CUSTOMER_NAME,
        ticket.EMAIL,
        ticket.DESCRIPTION,
        ticket.CATEGORY,
        ticket.ROWID
      ].some((value) =>
        String(value || "").toLowerCase().includes(searchText)
      );

      const matchesStatus =
        statusFilter === "All" ||
        ticket.STATUS === statusFilter;

      const matchesPriority =
        priorityFilter === "All" ||
        ticket.PRIORITY_STATUS === priorityFilter;

      return matchesSearch && matchesStatus && matchesPriority;

    });

  }, [tickets, search, statusFilter, priorityFilter]);

  // ========================================
  // DASHBOARD STATISTICS
  // ========================================

  const totalTickets = tickets.length;

  const openTickets = tickets.filter(
    (ticket) => ticket.STATUS === "Open"
  ).length;

  const progressTickets = tickets.filter(
    (ticket) => ticket.STATUS === "In Progress"
  ).length;

  const resolvedTickets = tickets.filter(
    (ticket) => ticket.STATUS === "Resolved"
  ).length;

  const highPriority = tickets.filter(
    (ticket) => ticket.PRIORITY_STATUS === "High"
  ).length;

  // ========================================
  // AUTHENTICATION LOADING
  // ========================================

  if (authLoading) {

    return (
      <div className="loading-state">
        <div className="loader"></div>
        <p>Verifying your QuickDesk account...</p>
      </div>
    );

  }

  // ========================================
  // PROTECTED DASHBOARD
  // ========================================

  if (!user) {

    return <LoginScreen message={authMessage} />;

  }

  // ========================================
  // USER INFORMATION
  // ========================================

  const fullName =
    `${user.first_name || ""} ${user.last_name || ""}`.trim() ||
    user.email ||
    "QuickDesk User";

  const userRole = user.role || "App User";

  const isAdmin = Boolean(user.is_admin);

  // ========================================
  // DASHBOARD
  // ========================================

  return (

    <div className="app">

      {/* SIDEBAR */}

      <aside className="sidebar">

        <div className="brand">

          <div className="brand-icon">Q</div>

          <div>
            <h2>QuickDesk</h2>
            <span>Support Management</span>
          </div>

        </div>

        <div className="sidebar-section">

          <p className="sidebar-label">WORKSPACE</p>

          <a href="#dashboard" className="nav-item active">
            <span>▦</span>
            Dashboard
          </a>

          <a href="#create-ticket" className="nav-item">
            <span>＋</span>
            Create Ticket
          </a>

          <a href="#tickets" className="nav-item">
            <span>▤</span>
            Support Tickets
          </a>

        </div>

        <div className="sidebar-bottom">

          <div className="admin-profile">

            <div className="avatar">
              {fullName.charAt(0).toUpperCase()}
            </div>

            <div className="profile-details">
              <strong>{fullName}</strong>
              <span>{userRole}</span>
            </div>

          </div>

          <button
            className="logout-btn"
            onClick={handleLogout}
          >
            ↪ Sign Out
          </button>

        </div>

      </aside>

      {/* MAIN CONTENT */}

      <main className="main-content">

        {/* HEADER */}

        <header className="topbar">

          <div>
            <h1>Dashboard</h1>
            <p>Manage your customer support operations.</p>
          </div>

          <div className="topbar-actions">

            <span className="logged-user">
              {fullName}
            </span>

            <button
              className="refresh-btn"
              onClick={loadTickets}
              disabled={loading}
            >
              ↻ Refresh
            </button>

          </div>

        </header>

        <div className="content-wrapper">

          {/* NOTIFICATION */}

          {notification && (

            <div className={`notification ${notification.type}`}>

              <span>
                {notification.type === "success" ? "✓" : "!"}
              </span>

              {notification.message}

            </div>

          )}

          {/* DASHBOARD */}

          <section id="dashboard">

            <div className="welcome-banner">

              <div>

                <span className="welcome-tag">
                  QUICKDESK WORKSPACE
                </span>

                <h2>Welcome back, {fullName}!</h2>

                <p>
                  Here's what's happening with your support tickets.
                </p>

              </div>

              <a href="#create-ticket" className="banner-btn">
                + Create New Ticket
              </a>

            </div>

            {/* STATISTICS */}

            <div className="stats-grid">

              <div className="stat-card">

                <div className="stat-top">
                  <span>Total Tickets</span>
                  <div className="stat-icon purple">▤</div>
                </div>

                <h2>{totalTickets}</h2>
                <p>All support requests</p>

              </div>

              <div className="stat-card">

                <div className="stat-top">
                  <span>Open Tickets</span>
                  <div className="stat-icon orange">◷</div>
                </div>

                <h2>{openTickets}</h2>
                <p>Awaiting attention</p>

              </div>

              <div className="stat-card">

                <div className="stat-top">
                  <span>In Progress</span>
                  <div className="stat-icon blue">↻</div>
                </div>

                <h2>{progressTickets}</h2>
                <p>Currently being handled</p>

              </div>

              <div className="stat-card">

                <div className="stat-top">
                  <span>Resolved</span>
                  <div className="stat-icon green">✓</div>
                </div>

                <h2>{resolvedTickets}</h2>
                <p>Successfully completed</p>

              </div>

            </div>

            <div className="overview-strip">

              <div>
                <span className="overview-dot red"></span>
                High Priority Tickets
              </div>

              <strong>{highPriority}</strong>

            </div>

          </section>

          {/* CREATE TICKET */}

          <section id="create-ticket" className="content-panel">

            <div className="panel-heading">

              <div>
                <span className="panel-tag">NEW REQUEST</span>
                <h2>Create Support Ticket</h2>
                <p>Enter customer information and describe the issue.</p>
              </div>

              <div className="heading-icon">＋</div>

            </div>

            <form onSubmit={createTicket}>

              <div className="form-grid">

                <div className="form-group">

                  <label>Ticket Title *</label>

                  <input
                    name="title"
                    placeholder="Example: Login problem"
                    value={form.title}
                    onChange={handleChange}
                    maxLength={200}
                    required
                  />

                </div>

                <div className="form-group">

                  <label>Customer Name *</label>

                  <input
                    name="customer_name"
                    placeholder="Enter customer name"
                    value={form.customer_name}
                    onChange={handleChange}
                    required
                  />

                </div>

                <div className="form-group">

                  <label>Email Address *</label>

                  <input
                    type="email"
                    name="email"
                    placeholder="customer@example.com"
                    value={form.email}
                    onChange={handleChange}
                    required
                  />

                </div>

                <div className="form-group">

                  <label>Category *</label>

                  <select
                    name="category"
                    value={form.category}
                    onChange={handleChange}
                    required
                  >

                    <option value="">Choose category</option>
                    <option value="Technical">Technical</option>
                    <option value="Billing">Billing</option>
                    <option value="Account">Account</option>
                    <option value="General">General</option>

                  </select>

                </div>

                <div className="form-group">

                  <label>Priority *</label>

                  <select
                    name="priority_status"
                    value={form.priority_status}
                    onChange={handleChange}
                    required
                  >

                    <option value="">Choose priority</option>
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>

                  </select>

                </div>

              </div>

              <div className="form-group description-group">

                <label>Issue Description *</label>

                <textarea
                  name="description"
                  placeholder="Describe the customer's issue in detail..."
                  value={form.description}
                  onChange={handleChange}
                  required
                />

              </div>

              <div className="form-footer">

                <p>* Required fields</p>

                <button
                  type="submit"
                  className="primary-btn"
                  disabled={submitting}
                >
                  {submitting
                    ? "Creating Ticket..."
                    : "＋ Create Support Ticket"}
                </button>

              </div>

            </form>

          </section>

          {/* SUPPORT TICKETS */}

          <section id="tickets" className="content-panel">

            <div className="panel-heading">

              <div>
                <span className="panel-tag">TICKET MANAGEMENT</span>
                <h2>Support Tickets</h2>
                <p>View, search, filter and manage customer requests.</p>
              </div>

              <span className="ticket-count">
                {filteredTickets.length} Tickets
              </span>

            </div>

            {/* FILTERS */}

            <div className="filter-toolbar">

              <div className="search-box">

                <span>⌕</span>

                <input
                  placeholder="Search tickets, customers, emails..."
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                />

              </div>

              <select
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value)
                }
              >

                <option value="All">All Statuses</option>
                <option value="Open">Open</option>
                <option value="In Progress">In Progress</option>
                <option value="Resolved">Resolved</option>

              </select>

              <select
                value={priorityFilter}
                onChange={(event) =>
                  setPriorityFilter(event.target.value)
                }
              >

                <option value="All">All Priorities</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>

              </select>

            </div>

            {/* TICKET TABLE */}

            {loading ? (

              <div className="loading-state">
                <div className="loader"></div>
                <p>Loading support tickets...</p>
              </div>

            ) : filteredTickets.length === 0 ? (

              <div className="empty-state">
                <div>▤</div>
                <h3>No tickets found</h3>
                <p>
                  There are no tickets matching your search or filters.
                </p>
              </div>

            ) : (

              <div className="table-wrapper">

                <table>

                  <thead>

                    <tr>
                      <th>TICKET</th>
                      <th>CUSTOMER</th>
                      <th>CATEGORY</th>
                      <th>PRIORITY</th>
                      <th>STATUS</th>
                      <th>ACTIONS</th>
                    </tr>

                  </thead>

                  <tbody>

                    {filteredTickets.map((ticket) => (

                      <tr key={ticket.ROWID}>

                        <td>

                          <div className="ticket-title">
                            <strong>{ticket.TITLE}</strong>
                            <span>#{ticket.ROWID}</span>
                          </div>

                        </td>

                        <td>

                          <div className="customer-info">
                            <strong>{ticket.CUSTOMER_NAME}</strong>
                            <span>{ticket.EMAIL}</span>
                          </div>

                        </td>

                        <td>

                          <span className="category-badge">
                            {ticket.CATEGORY}
                          </span>

                        </td>

                        <td>

                          <span
                            className={`priority-badge ${
                              String(ticket.PRIORITY_STATUS || "").toLowerCase()
                            }`}
                          >
                            {ticket.PRIORITY_STATUS}
                          </span>

                        </td>

                        <td>

                          <select
                            className={`status-select ${
                              String(ticket.STATUS || "")
                                .toLowerCase()
                                .replace(" ", "-")
                            }`}
                            value={ticket.STATUS}
                            onChange={(event) =>
                              updateTicket(
                                ticket.ROWID,
                                event.target.value
                              )
                            }
                          >

                            <option value="Open">Open</option>

                            <option value="In Progress">
                              In Progress
                            </option>

                            <option value="Resolved">Resolved</option>

                          </select>

                        </td>

                        <td>

                          {isAdmin ? (

                            <button
                              className="delete-btn"
                              onClick={() =>
                                deleteTicket(ticket.ROWID)
                              }
                              title="Delete ticket"
                            >
                              Delete
                            </button>

                          ) : (

                            <span className="restricted-label">
                              Admin only
                            </span>

                          )}

                        </td>

                      </tr>

                    ))}

                  </tbody>

                </table>

              </div>

            )}

          </section>

        </div>

        {/* FOOTER */}

        <footer className="footer">

          <p>
            © 2026 QuickDesk. All rights reserved.
          </p>

          <span>Powered by Zoho Catalyst</span>

        </footer>

      </main>

    </div>

  );

}

export default App;
