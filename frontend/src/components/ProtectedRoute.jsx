import { Navigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading, user } = useAuth();
  console.log(
    "ProtectedRoute: loading=",
    loading,
    "isAuthenticated=",
    isAuthenticated,
    "authToken=",
    localStorage.getItem("authToken"),
  );

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-sage-400 mx-auto mb-4"></div>
          <p className="text-gray-600">Cargando...</p>
        </div>
      </div>
    );
  }

  // Verificar si hay usuario invitado en localStorage
  const guestId = localStorage.getItem("guestId");
  const guestExpires = localStorage.getItem("guestExpires");
  const isGuestValid =
    guestId && guestExpires && new Date(guestExpires) > new Date();

  // Verificar si hay token de autenticación (mientras Firebase confirma)
  const authToken = localStorage.getItem("authToken");

  if (!isAuthenticated && !isGuestValid && !authToken) {
    return <Navigate to="/login" replace />;
  }

  // Si hay token pero isAuthenticated aún es false (esperando Firebase),
  // permitir el acceso temporalmente. Firebase onAuthChange eventualmente actualizará el estado.
  // También podríamos mostrar un mensaje de "verificando..." pero por simplicidad continuamos.
  return children;
};

export default ProtectedRoute;
