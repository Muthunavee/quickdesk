import React from "react";
import { useAuth } from "../context/AuthContext";

function Login() {

    const { login } = useAuth();

    return (
        <div className="login-container">

            <div className="login-card">

                <div className="login-logo">
                    Q
                </div>

                <h1>QuickDesk</h1>

                <p>Smart Support Ticket Management</p>

                <h2>Welcome Back!</h2>

                <p>
                    Sign in to access your support workspace.
                </p>

                <button
                    className="login-button"
                    onClick={login}
                >
                    Sign In with QuickDesk
                </button>

                <div className="login-footer">
                    Powered by Zoho Catalyst
                </div>

            </div>

        </div>
    );
}

export default Login;