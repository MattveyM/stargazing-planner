import { createContext, useContext } from "react";

// Shared login state for the whole app: { user, loading, logIn, signUp, logOut }.
// The AuthProvider component fills it in; any component can read it with useAuth().
export const AuthContext = createContext(null);

export function useAuth() {
  return useContext(AuthContext);
}
