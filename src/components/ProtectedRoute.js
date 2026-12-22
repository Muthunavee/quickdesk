import React from "react";
import { useAuth } from "../context/AuthContext";
import Login from "./Login";

function ProtectedRoute({ children }) {

    const { user, loading } = useAuth();

    if (loading) {

        return (
            <div className="auth-loading">
                <h2>QuickDesk</h2>
                <p>Verifying your authentication...</p>
            </div>
        );
    }

    if (!user) {
        return <Login />;
    }

    return children;
}

export default ProtectedRoute;