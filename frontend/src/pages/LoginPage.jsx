import { Navigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import LoginForm from "../components/LoginForm";

const LoginPage = () => {
  const { isAuthenticated, loading } = useAuth();
  const [forceShowForm, setForceShowForm] = useState(false);

  useEffect(() => {
    let timer;
    if (loading) {
      timer = setTimeout(() => {
        console.log(
          "LoginPage - timeout alcanzado, forzando mostrar formulario",
        );
        setForceShowForm(true);
      }, 3000); // 3 segundos
    } else {
      setForceShowForm(false);
    }
    return () => clearTimeout(timer);
  }, [loading]);

  console.log(
    "LoginPage - loading:",
    loading,
    "isAuthenticated:",
    isAuthenticated,
    "forceShowForm:",
    forceShowForm,
  );

  // Verificar si hay usuario invitado en localStorage
  const guestId = localStorage.getItem("guestId");
  const guestExpires = localStorage.getItem("guestExpires");
  const isGuestValid =
    guestId && guestExpires && new Date(guestExpires) > new Date();

  // Si está cargando y no hemos forzado mostrar formulario, mostrar un spinner breve (o nada)
  if (loading && !forceShowForm) {
    console.log(
      "LoginPage - mostrando spinner porque loading es true y forceShowForm es false",
    );
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-sage-400 mx-auto mb-4"></div>
          <p className="text-gray-600">Cargando...</p>
        </div>
      </div>
    );
  }

  // Si ya está autenticado (usuario regular o invitado), redirigir a chat
  if (isAuthenticated || isGuestValid) {
    return <Navigate to="/chat" replace />;
  }

  // Si no está autenticado, mostrar el formulario de login
  return <LoginForm />;
};

export default LoginPage;
