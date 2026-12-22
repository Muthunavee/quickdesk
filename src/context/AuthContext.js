import React, {
    createContext,
    useContext,
    useEffect,
    useState
} from "react";

const AuthContext = createContext(null);

const LOGIN_URL =
    "https://quickdesk-951657247.development.catalystserverless.com/__catalyst/auth/login";

export function AuthProvider({ children }) {

    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {

        let active = true;

        async function checkAuthentication() {

            try {

                if (!window.catalyst?.auth) {
                    throw new Error("Catalyst SDK is not initialized");
                }

                const result =
                    await window.catalyst.auth.isUserAuthenticated();

                if (!active) return;

                const details = result.content;

                setUser({
                    firstName: details.first_name,
                    lastName: details.last_name,
                    email: details.email_id,
                    role: details.role_details?.role_name || details.user_type,
                    userId: details.user_id
                });

            } catch (error) {

                console.log("Authentication check:", error.message);

                if (active) {
                    setUser(null);
                }

            } finally {

                if (active) {
                    setLoading(false);
                }
            }
        }

        checkAuthentication();

        return () => {
            active = false;
        };

    }, []);

    function login() {
        window.location.href = LOGIN_URL;
    }

    function logout() {

        if (window.catalyst?.auth) {

            const redirectURL = LOGIN_URL;

            window.catalyst.auth.signOut(redirectURL);

        } else {

            window.location.href = LOGIN_URL;
        }
    }

    return (
        <AuthContext.Provider
            value={{
                user,
                loading,
                login,
                logout,
                isAuthenticated: Boolean(user)
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}