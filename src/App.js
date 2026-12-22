import { useEffect, useState } from "react";
import "./App.css";

const API_BASE =
    "https://quickdesk-951657247.development.catalystserverless.com/server/quickdesk-function";
    
// Reusable API request function
async function apiRequest(endpoint, options = {}) {
    let response;

    try {
        response = await fetch(`${API_BASE}${endpoint}`, options);
    } catch (error) {
        throw new Error(
            "Cannot connect to QuickDesk backend. Check CORS and function deployment."
        );
    }

    const text = await response.text();

    let result;

    try {
        result = JSON.parse(text);
    } catch {
        throw new Error(
            `Backend returned an invalid response. HTTP ${response.status}. Check your Catalyst function URL and deployment.`
        );
    }

    if (!response.ok || !result.success) {
        throw new Error(result.message || "API request failed");
    }

    return result;
}

function App() {
    const [tickets, setTickets] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [form, setForm] = useState({
        title: "",
        customer_name: "",
        email: "",
        category: "",
        priority_status: "",
        description: ""
    });

    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState("All");
    const [submitting, setSubmitting] = useState(false);

    // FETCH TICKETS
    const loadTickets = async () => {
        try {
            setLoading(true);
            setError("");

            const result = await apiRequest("/tickets");

            setTickets(result.data || []);

        } catch (err) {
            console.error("Load Tickets Error:", err);
            setError(err.message);

        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadTickets();
    }, []);

    // INPUT HANDLING
    const handleChange = (event) => {
        const { name, value } = event.target;

        setForm(previous => ({
            ...previous,
            [name]: value
        }));
    };

    // CREATE TICKET
    const createTicket = async (event) => {
        event.preventDefault();

        try {
            setSubmitting(true);
            setError("");

            const result = await apiRequest("/tickets", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(form)
            });

            alert(result.message);

            setForm({
                title: "",
                customer_name: "",
                email: "",
                category: "",
                priority_status: "",
                description: ""
            });

            await loadTickets();

        } catch (err) {
            console.error("Create Ticket Error:", err);
            alert(err.message);

        } finally {
            setSubmitting(false);
        }
    };

    // UPDATE TICKET
    const updateTicket = async (id, status) => {
        try {
            const result = await apiRequest(`/tickets/${id}`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ status })
            });

            alert(result.message);

            await loadTickets();

        } catch (err) {
            console.error("Update Ticket Error:", err);
            alert(err.message);
        }
    };

    // DELETE TICKET
    const deleteTicket = async (id) => {
        if (!window.confirm("Are you sure you want to delete this ticket?")) {
            return;
        }

        try {
            const result = await apiRequest(`/tickets/${id}`, {
                method: "DELETE"
            });

            alert(result.message);

            await loadTickets();

        } catch (err) {
            console.error("Delete Ticket Error:", err);
            alert(err.message);
        }
    };

    // SEARCH AND FILTER
    const filteredTickets = tickets.filter(ticket => {
        const searchText = search.toLowerCase();

        const matchesSearch =
            String(ticket.TITLE || "").toLowerCase().includes(searchText) ||
            String(ticket.CUSTOMER_NAME || "").toLowerCase().includes(searchText) ||
            String(ticket.EMAIL || "").toLowerCase().includes(searchText);

        const matchesPriority =
            filter === "All" ||
            ticket.PRIORITY_STATUS === filter;

        return matchesSearch && matchesPriority;
    });

    // DASHBOARD STATISTICS
    const totalTickets = tickets.length;

    const openTickets = tickets.filter(
        ticket => ticket.STATUS === "Open"
    ).length;

    const progressTickets = tickets.filter(
        ticket => ticket.STATUS === "In Progress"
    ).length;

    const resolvedTickets = tickets.filter(
        ticket => ticket.STATUS === "Resolved"
    ).length;

    return (
        <div className="app">

            <header className="header">
                <div>
                    <h1>QuickDesk</h1>
                    <p>Smart Support Ticket Management</p>
                </div>

                <span className="header-badge">
                    Admin Dashboard
                </span>
            </header>

            <main className="container">

                {/* DASHBOARD STATISTICS */}

                <section className="dashboard">

                    <div className="stat-card">
                        <p>Total Tickets</p>
                        <h2>{totalTickets}</h2>
                    </div>

                    <div className="stat-card">
                        <p>Open Tickets</p>
                        <h2>{openTickets}</h2>
                    </div>

                    <div className="stat-card">
                        <p>In Progress</p>
                        <h2>{progressTickets}</h2>
                    </div>

                    <div className="stat-card">
                        <p>Resolved</p>
                        <h2>{resolvedTickets}</h2>
                    </div>

                </section>

                {/* CREATE TICKET */}

                <section className="panel">

                    <h2>Create Support Ticket</h2>

                    <form onSubmit={createTicket}>

                        <div className="form-grid">

                            <input
                                name="title"
                                placeholder="Ticket Title"
                                value={form.title}
                                onChange={handleChange}
                                required
                            />

                            <input
                                name="customer_name"
                                placeholder="Customer Name"
                                value={form.customer_name}
                                onChange={handleChange}
                                required
                            />

                            <input
                                type="email"
                                name="email"
                                placeholder="Email Address"
                                value={form.email}
                                onChange={handleChange}
                                required
                            />

                            <select
                                name="category"
                                value={form.category}
                                onChange={handleChange}
                                required
                            >
                                <option value="">Select Category</option>
                                <option value="Technical">Technical</option>
                                <option value="Billing">Billing</option>
                                <option value="Account">Account</option>
                                <option value="General">General</option>
                            </select>

                            <select
                                name="priority_status"
                                value={form.priority_status}
                                onChange={handleChange}
                                required
                            >
                                <option value="">Select Priority</option>
                                <option value="Low">Low</option>
                                <option value="Medium">Medium</option>
                                <option value="High">High</option>
                            </select>

                        </div>

                        <textarea
                            name="description"
                            placeholder="Describe your problem..."
                            value={form.description}
                            onChange={handleChange}
                            required
                        />

                        <button
                            type="submit"
                            className="primary-btn"
                            disabled={submitting}
                        >
                            {submitting ? "Creating..." : "Create Ticket"}
                        </button>

                    </form>

                </section>

                {/* TICKET LIST */}

                <section className="panel">

                    <div className="section-heading">

                        <h2>Support Tickets</h2>

                        <button
                            className="refresh-btn"
                            onClick={loadTickets}
                        >
                            Refresh
                        </button>

                    </div>

                    <div className="filters">

                        <input
                            placeholder="Search tickets..."
                            value={search}
                            onChange={event =>
                                setSearch(event.target.value)
                            }
                        />

                        <select
                            value={filter}
                            onChange={event =>
                                setFilter(event.target.value)
                            }
                        >
                            <option value="All">All Priorities</option>
                            <option value="High">High</option>
                            <option value="Medium">Medium</option>
                            <option value="Low">Low</option>
                        </select>

                    </div>

                    {loading && <p>Loading tickets...</p>}

                    {error && (
                        <div className="error-message">
                            {error}
                            <button onClick={loadTickets}>
                                Retry
                            </button>
                        </div>
                    )}

                    {!loading && !error &&
                        filteredTickets.length === 0 && (
                            <p className="empty-message">
                                No tickets found.
                            </p>
                        )}

                    <div className="ticket-list">

                        {filteredTickets.map(ticket => (

                            <article
                                className="ticket-card"
                                key={ticket.ROWID}
                            >

                                <div className="ticket-top">

                                    <div>
                                        <h3>{ticket.TITLE}</h3>

                                        <p className="ticket-id">
                                            Ticket #{ticket.ROWID}
                                        </p>
                                    </div>

                                    <span className={`priority ${String(ticket.PRIORITY_STATUS || "").toLowerCase()}`}>
                                        {ticket.PRIORITY_STATUS}
                                    </span>

                                </div>

                                <p>
                                    <strong>Customer:</strong>{" "}
                                    {ticket.CUSTOMER_NAME}
                                </p>

                                <p>
                                    <strong>Email:</strong>{" "}
                                    {ticket.EMAIL}
                                </p>

                                <p>
                                    <strong>Category:</strong>{" "}
                                    {ticket.CATEGORY}
                                </p>

                                <p>
                                    <strong>Description:</strong>{" "}
                                    {ticket.DESCRIPTION}
                                </p>

                                <div className="ticket-actions">

                                    <select
                                        value={ticket.STATUS}
                                        onChange={event =>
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
                                        <option value="Resolved">
                                            Resolved
                                        </option>
                                    </select>

                                    <button
                                        className="delete-btn"
                                        onClick={() =>
                                            deleteTicket(ticket.ROWID)
                                        }
                                    >
                                        Delete
                                    </button>

                                </div>

                            </article>

                        ))}

                    </div>

                </section>

            </main>

            <footer>
                <p>
                    QuickDesk © 2026 | Powered by Zoho Catalyst
                </p>
            </footer>

        </div>
    );
}

export default App;