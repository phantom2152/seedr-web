import Dashboard from "./components/Dashboard";
import ErrorScreen from "./components/ErrorScreen";
import LoadingScreen from "./components/LoadingScreen";
import Login from "./components/Login";
import { useAuth } from "./hooks/useAuth";

export default function App() {
  const auth = useAuth();

  switch (auth.state) {
    case "loading":
      return <LoadingScreen />;
    case "unauthenticated":
      return <Login onLogin={auth.markAuthenticated} />;
    case "error":
      return <ErrorScreen message={auth.error} onRetry={auth.retry} />;
    case "authenticated":
      return <Dashboard onUnauthorized={auth.markUnauthenticated} />;
  }
}
