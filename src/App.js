import React, { useEffect, useState } from "react";

const API_BASE =
  "https://quickdesk-951657247.development.catalystserverless.com/server/quickdesk-function";

const LOGIN_URL =
  "https://quickdesk-951657247.development.catalystserverless.com/__catalyst/auth/login";

async function apiRequest(endpoint, options = {}) {
  const tokenResponse =
    await window.catalyst.auth.generateAuthToken();

  const token = tokenResponse?.access_token;

  if (!token) {
    throw new Error("Unable to generate authentication token");
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: token,
      "Content-Type": "application/json"
    }
  });

  const result = await response.json();

  if (!response.ok || result.success === false) {
    throw new Error(result.message || "API request failed");
  }

  return result.data;
}

function App() {
  const [user, setUser] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedTicket, setSelectedTicket] = useState(null);
  const [comments, setComments] = useState([]);
  const [activities, setActivities] = useState([]);

  const [commentText, setCommentText] = useState("");
  const [sending, setSending] = useState(false);

  const [form, setForm] = useState({
    title: "",
    description: "",
    customer_name: "",
    email: "",
    category: "Technical",
    priority_status: "Medium"
  });

  const [search, setSearch] = useState("");

  const isAdmin = Boolean(user?.is_admin);

  // AUTHENTICATION
  useEffect(() => {
    checkAuthentication();
  }, []);

  async function checkAuthentication() {
    try {
      if (!window.catalyst?.auth) {
        throw new Error("Catalyst SDK is not initialized");
      }

      let authResult = null;

      try {
        authResult =
          await window.catalyst.auth.isUserAuthenticated();
      } catch (error) {
        // Not logged in yet: show the login screen without an error
        console.log("User is not logged in:", error);
      }

      if (!authResult) {
        return;
      }

      const currentUser = await apiRequest("/auth/me");

      setUser(currentUser);

      await loadTickets();
    } catch (err) {
      console.error("Authentication error:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // LOGOUT
  function logout() {
    const confirmed = window.confirm(
      "Are you sure you want to logout?"
    );

    if (!confirmed) return;

    try {
      // Clear application-specific stored tokens, if present.
      localStorage.removeItem("access_token");
      localStorage.removeItem("refresh_token");

      // Clear the current user from the React application.
      setUser(null);
      setTickets([]);
      setSelectedTicket(null);

      // Sign out through Catalyst and return to this website.
      window.catalyst.auth.signOut(window.location.origin);

    } catch (err) {
      console.error("Logout error:", err);

      // Fallback navigation.
      window.location.replace(window.location.origin);
    }
  }

  // LOAD TICKETS
  async function loadTickets() {
    try {
      const data = await apiRequest("/tickets");
      setTickets(data || []);
    } catch (err) {
      console.error("Load tickets error:", err);
      setError(err.message);
    }
  }

  // CREATE TICKET
  async function createTicket(event) {
    event.preventDefault();

    try {
      await apiRequest("/tickets", {
        method: "POST",
        body: JSON.stringify(form)
      });

      setForm({
        title: "",
        description: "",
        customer_name: "",
        email: "",
        category: "Technical",
        priority_status: "Medium"
      });

      await loadTickets();

      alert("Ticket created successfully!");
    } catch (err) {
      alert(err.message);
    }
  }

  // OPEN TICKET DETAILS
  async function openTicket(ticket) {
    try {
      setSelectedTicket(ticket);

      const [commentData, activityData] = await Promise.all([
        apiRequest(`/tickets/${ticket.ROWID}/comments`),
        apiRequest(`/tickets/${ticket.ROWID}/activity`)
      ]);

      setComments(commentData || []);
      setActivities(activityData || []);

    } catch (err) {
      alert(err.message);
      setSelectedTicket(null);
    }
  }

  // REFRESH CONVERSATION
  async function refreshTicketConversation() {
    if (!selectedTicket) return;

    const [commentData, activityData] = await Promise.all([
      apiRequest(`/tickets/${selectedTicket.ROWID}/comments`),
      apiRequest(`/tickets/${selectedTicket.ROWID}/activity`)
    ]);

    setComments(commentData || []);
    setActivities(activityData || []);
  }

  // SEND COMMENT
  async function sendComment(event) {
    event.preventDefault();

    if (!commentText.trim() || !selectedTicket) return;

    try {
      setSending(true);

      await apiRequest(
        `/tickets/${selectedTicket.ROWID}/comments`,
        {
          method: "POST",
          body: JSON.stringify({
            message: commentText
          })
        }
      );

      setCommentText("");

      await refreshTicketConversation();

    } catch (err) {
      alert(err.message);
    } finally {
      setSending(false);
    }
  }

  // UPDATE TICKET STATUS
  async function updateStatus(ticketId, status) {
    try {
      await apiRequest(`/tickets/${ticketId}`, {
        method: "PUT",
        body: JSON.stringify({ status })
      });

      await loadTickets();

      const updated = await apiRequest(`/tickets/${ticketId}`);

      setSelectedTicket(updated);

      await refreshTicketConversation();

    } catch (err) {
      alert(err.message);
    }
  }

  // DELETE TICKET
  async function deleteTicket(ticketId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this ticket?"
    );

    if (!confirmed) return;

    try {
      await apiRequest(`/tickets/${ticketId}`, {
        method: "DELETE"
      });

      setSelectedTicket(null);

      await loadTickets();

      alert("Ticket deleted successfully");

    } catch (err) {
      alert(err.message);
    }
  }

  // SEARCH
  const filteredTickets = tickets.filter(ticket => {
    const value = search.toLowerCase();

    return (
      String(ticket.TITLE || "").toLowerCase().includes(value) ||
      String(ticket.CUSTOMER_NAME || "").toLowerCase().includes(value) ||
      String(ticket.EMAIL || "").toLowerCase().includes(value)
    );
  });

  // DASHBOARD STATISTICS
  const totalTickets = tickets.length;

  const openCount = tickets.filter(
    ticket => ticket.STATUS === "Open"
  ).length;

  const progressCount = tickets.filter(
    ticket => ticket.STATUS === "In Progress"
  ).length;

  const resolvedCount = tickets.filter(
    ticket => ticket.STATUS === "Resolved"
  ).length;

  // LOADING
  if (loading) {
    return (
      <div style={styles.center}>
        <h2>Loading QuickDesk...</h2>
      </div>
    );
  }

  // LOGIN SCREEN
  if (!user) {
    return (
      <div style={styles.loginPage}>
        <div style={styles.loginCard}>
          <h1>QuickDesk</h1>

          <p>Smart Support Ticket Management System</p>

          {error && (
            <p style={styles.error}>{error}</p>
          )}

          <button
            style={styles.primaryButton}
            onClick={() => {
              window.location.href = LOGIN_URL;
            }}
          >
            Login / Sign Up
          </button>
        </div>
      </div>
    );
  }

  // MAIN DASHBOARD
  return (
    <div style={styles.app}>

      {/* HEADER WITH LOGOUT BUTTON */}

      <header style={styles.header}>

        <div>
          <h1 style={{ margin: 0 }}>QuickDesk</h1>

          <small>Smart Support Management</small>
        </div>

        <div style={styles.profile}>

          <div style={styles.userInformation}>
            <strong>
              {user.first_name || user.email}
            </strong>

            <div style={{ fontSize: 12 }}>
              {isAdmin ? "Administrator" : "Customer"}
            </div>
          </div>

          <button
            style={styles.logoutButton}
            onClick={logout}
          >
            ↪ Logout
          </button>

        </div>

      </header>

      <main style={styles.container}>

        {/* TICKET DETAILS PAGE */}

        {selectedTicket ? (

          <section>

            <button
              style={styles.secondaryButton}
              onClick={() => {
                setSelectedTicket(null);
                setComments([]);
                setActivities([]);
              }}
            >
              ← Back to Dashboard
            </button>

            <div style={styles.detailsCard}>

              <h2>{selectedTicket.TITLE}</h2>

              <p>{selectedTicket.DESCRIPTION}</p>

              <div style={styles.infoGrid}>

                <div>
                  <strong>Customer</strong>
                  <p>{selectedTicket.CUSTOMER_NAME}</p>
                </div>

                <div>
                  <strong>Email</strong>
                  <p>{selectedTicket.EMAIL}</p>
                </div>

                <div>
                  <strong>Category</strong>
                  <p>{selectedTicket.CATEGORY}</p>
                </div>

                <div>
                  <strong>Priority</strong>
                  <p>{selectedTicket.PRIORITY_STATUS}</p>
                </div>

              </div>

              <div style={styles.statusArea}>

                <strong>Status: </strong>

                {isAdmin ? (

                  <select
                    value={selectedTicket.STATUS}
                    onChange={event =>
                      updateStatus(
                        selectedTicket.ROWID,
                        event.target.value
                      )
                    }
                    style={styles.input}
                  >
                    <option value="Open">Open</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Resolved">Resolved</option>
                  </select>

                ) : (

                  <span>{selectedTicket.STATUS}</span>

                )}

              </div>

            </div>

            {/* CONVERSATION AND ACTIVITY */}

            <div style={styles.twoColumns}>

              <section style={styles.detailsCard}>

                <h2>Conversation</h2>

                <div style={styles.commentList}>

                  {comments.length === 0 ? (

                    <p>No messages yet. Start the conversation.</p>

                  ) : (

                    comments.map(comment => (

                      <div
                        key={comment.ROWID}
                        style={styles.comment}
                      >

                        <div style={styles.commentHeader}>

                          <strong>{comment.USER_NAME}</strong>

                          <span style={styles.roleBadge}>
                            {comment.USER_ROLE}
                          </span>

                        </div>

                        <p>{comment.MESSAGE}</p>

                        <small>{comment.CREATEDTIME}</small>

                      </div>

                    ))

                  )}

                </div>

                <form onSubmit={sendComment}>

                  <textarea
                    style={styles.textarea}
                    placeholder="Write your message..."
                    value={commentText}
                    onChange={event =>
                      setCommentText(event.target.value)
                    }
                    maxLength={3000}
                    required
                  />

                  <button
                    style={styles.primaryButton}
                    disabled={sending}
                  >
                    {sending ? "Sending..." : "Send Message"}
                  </button>

                </form>

              </section>

              {/* ACTIVITY TIMELINE */}

              <section style={styles.detailsCard}>

                <h2>Activity Timeline</h2>

                <div style={styles.timeline}>

                  {activities.map((activity, index) => (

                    <div
                      key={activity.rowId || index}
                      style={styles.timelineItem}
                    >

                      <div style={styles.timelineDot} />

                      <div>

                        <strong>{activity.userName}</strong>

                        <p style={{ margin: "6px 0" }}>
                          {activity.message}
                        </p>

                        <small>
                          {activity.createdTime || "Time unavailable"}
                        </small>

                      </div>

                    </div>

                  ))}

                </div>

              </section>

            </div>

            {isAdmin && (

              <button
                style={styles.deleteButton}
                onClick={() =>
                  deleteTicket(selectedTicket.ROWID)
                }
              >
                Delete Ticket
              </button>

            )}

          </section>

        ) : (

          <>

            {/* DASHBOARD */}

            <h2>
              {isAdmin ? "Admin Dashboard" : "My Tickets"}
            </h2>

            {/* STATISTICS */}

            <div style={styles.stats}>

              <Stat
                title="Total Tickets"
                value={totalTickets}
              />

              <Stat
                title="Open"
                value={openCount}
              />

              <Stat
                title="In Progress"
                value={progressCount}
              />

              <Stat
                title="Resolved"
                value={resolvedCount}
              />

            </div>

            {/* CREATE TICKET */}

            <section style={styles.detailsCard}>

              <h2>Create New Ticket</h2>

              <form onSubmit={createTicket}>

                <div style={styles.formGrid}>

                  <input
                    style={styles.input}
                    placeholder="Ticket title"
                    value={form.title}
                    onChange={event =>
                      setForm({
                        ...form,
                        title: event.target.value
                      })
                    }
                    required
                  />

                  <input
                    style={styles.input}
                    placeholder="Customer name"
                    value={form.customer_name}
                    onChange={event =>
                      setForm({
                        ...form,
                        customer_name: event.target.value
                      })
                    }
                    required
                  />

                  <input
                    style={styles.input}
                    type="email"
                    placeholder="Email address"
                    value={form.email}
                    onChange={event =>
                      setForm({
                        ...form,
                        email: event.target.value
                      })
                    }
                    required
                  />

                  <select
                    style={styles.input}
                    value={form.category}
                    onChange={event =>
                      setForm({
                        ...form,
                        category: event.target.value
                      })
                    }
                  >
                    <option value="Technical">Technical Support</option>
                    <option>Billing</option>
                    <option>Account</option>
                    <option>General</option>
                  </select>

                  <select
                    style={styles.input}
                    value={form.priority_status}
                    onChange={event =>
                      setForm({
                        ...form,
                        priority_status: event.target.value
                      })
                    }
                  >
                    <option>Low</option>
                    <option>Medium</option>
                    <option>High</option>
                  </select>

                </div>

                <textarea
                  style={styles.textarea}
                  placeholder="Describe your issue..."
                  value={form.description}
                  onChange={event =>
                    setForm({
                      ...form,
                      description: event.target.value
                    })
                  }
                  required
                />

                <button style={styles.primaryButton}>
                  Create Ticket
                </button>

              </form>

            </section>

            {/* TICKET LIST */}

            <section style={styles.detailsCard}>

              <h2>
                {isAdmin ? "All Tickets" : "My Tickets"}
              </h2>

              <input
                style={styles.input}
                placeholder="Search tickets..."
                value={search}
                onChange={event =>
                  setSearch(event.target.value)
                }
              />

              <div style={{ overflowX: "auto" }}>

                <table style={styles.table}>

                  <thead>
                    <tr>
                      <th>Ticket</th>
                      <th>Customer</th>
                      <th>Priority</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>

                    {filteredTickets.map(ticket => (

                      <tr key={ticket.ROWID}>

                        <td>{ticket.TITLE}</td>

                        <td>{ticket.CUSTOMER_NAME}</td>

                        <td>{ticket.PRIORITY_STATUS}</td>

                        <td>{ticket.STATUS}</td>

                        <td>

                          <button
                            style={styles.secondaryButton}
                            onClick={() => openTicket(ticket)}
                          >
                            View Details
                          </button>

                        </td>

                      </tr>

                    ))}

                    {filteredTickets.length === 0 && (

                      <tr>
                        <td colSpan="5">
                          No tickets found.
                        </td>
                      </tr>

                    )}

                  </tbody>

                </table>

              </div>

            </section>

          </>

        )}

      </main>

    </div>
  );
}

// STATISTICS COMPONENT

function Stat({ title, value }) {
  return (
    <div style={styles.statCard}>
      <p>{title}</p>
      <h2>{value}</h2>
    </div>
  );
}

// STYLING

const styles = {

  app: {
    minHeight: "100vh",
    background: "#f4f5fb",
    fontFamily: "Arial, sans-serif",
    color: "#20233a"
  },

  header: {
    background: "#241b48",
    color: "white",
    padding: "20px 5%",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 15
  },

  profile: {
    display: "flex",
    alignItems: "center",
    gap: 20
  },

  userInformation: {
    textAlign: "right"
  },

  logoutButton: {
    background: "#ef4444",
    color: "#ffffff",
    border: "none",
    padding: "12px 22px",
    borderRadius: "8px",
    cursor: "pointer",
    fontWeight: "bold",
    fontSize: "14px"
  },

  container: {
    width: "90%",
    maxWidth: 1250,
    margin: "30px auto"
  },

  loginPage: {
    minHeight: "100vh",
    display: "grid",
    placeItems: "center",
    background: "#241b48"
  },

  loginCard: {
    background: "white",
    padding: 40,
    borderRadius: 15,
    textAlign: "center",
    width: "min(350px, 85%)"
  },

  center: {
    minHeight: "100vh",
    display: "grid",
    placeItems: "center"
  },

  detailsCard: {
    background: "white",
    padding: 25,
    borderRadius: 12,
    margin: "20px 0",
    boxShadow: "0 3px 15px rgba(0,0,0,0.05)"
  },

  stats: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
    gap: 15
  },

  statCard: {
    background: "white",
    padding: 20,
    borderRadius: 12,
    marginTop: 15
  },

  formGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 12,
    marginBottom: 12
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: 12,
    border: "1px solid #ddd",
    borderRadius: 7,
    margin: "8px 0",
    fontSize: 14
  },

  textarea: {
    width: "100%",
    minHeight: 100,
    boxSizing: "border-box",
    padding: 12,
    border: "1px solid #ddd",
    borderRadius: 7,
    margin: "10px 0",
    fontFamily: "Arial, sans-serif",
    fontSize: 14
  },

  primaryButton: {
    background: "#6546d7",
    color: "white",
    border: "none",
    padding: "12px 20px",
    borderRadius: 7,
    cursor: "pointer",
    marginTop: 8
  },

  secondaryButton: {
    background: "#eeeafd",
    color: "#5134b5",
    border: "none",
    padding: "9px 13px",
    borderRadius: 6,
    cursor: "pointer",
    margin: "8px 0"
  },

  deleteButton: {
    background: "#d93636",
    color: "white",
    border: "none",
    padding: "12px 18px",
    borderRadius: 7,
    cursor: "pointer"
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    marginTop: 15,
    textAlign: "left"
  },

  infoGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
    gap: 15
  },

  statusArea: {
    marginTop: 15
  },

  twoColumns: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
    gap: 20
  },

  commentList: {
    maxHeight: 400,
    overflowY: "auto"
  },

  comment: {
    padding: 15,
    borderRadius: 8,
    background: "#f5f3fc",
    marginBottom: 12
  },

  commentHeader: {
    display: "flex",
    justifyContent: "space-between",
    gap: 10
  },

  roleBadge: {
    fontSize: 11,
    background: "#e5ddff",
    padding: "4px 8px",
    borderRadius: 10
  },

  timeline: {
    marginTop: 20
  },

  timelineItem: {
    display: "flex",
    gap: 15,
    paddingBottom: 25,
    borderLeft: "2px solid #ddd",
    paddingLeft: 18,
    position: "relative"
  },

  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: "50%",
    background: "#6546d7",
    position: "absolute",
    left: -6,
    top: 4
  },

  error: {
    color: "red"
  }

};

export default App;
