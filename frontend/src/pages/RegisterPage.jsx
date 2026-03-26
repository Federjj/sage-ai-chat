import { Navigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import RegisterForm from "../components/RegisterForm";

const RegisterPage = () => {
  const { isAuthenticated, loading } = useAuth();
  const [forceShowForm, setForceShowForm] = useState(false);

  useEffect(() => {
    let timer;
    if (loading) {
      timer = setTimeout(() => {
        console.log(
          "RegisterPage - timeout alcanzado, forzando mostrar formulario",
        );
        setForceShowForm(true);
      }, 3000); // 3 segundos
    } else {
      setForceShowForm(false);
    }
    return () => clearTimeout(timer);
  }, [loading]);

  // Verificar si hay usuario invitado en localStorage
  const guestId = localStorage.getItem("guestId");
  const guestExpires = localStorage.getItem("guestExpires");
  const isGuestValid =
    guestId && guestExpires && new Date(guestExpires) > new Date();

  // Si está cargando y no hemos forzado mostrar formulario, mostrar un spinner breve (o nada)
  if (loading && !forceShowForm) {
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

  // Si no está autenticado, mostrar el formulario de registro
  return <RegisterForm />;
};

export default RegisterPage;
