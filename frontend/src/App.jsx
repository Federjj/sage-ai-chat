import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import { Provider } from "react-redux";
import { store } from "./store/store";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import ChatPage from "./pages/ChatPage";
import ProtectedRoute from "./components/ProtectedRoute";

function App() {
  // Verificar si Firebase está configurado
  const firebaseConfigured = import.meta.env.VITE_FIREBASE_API_KEY;

  if (!firebaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-sage-50 to-sage-100">
        <div className="max-w-md w-full bg-white p-8 rounded-2xl shadow-lg text-center">
          <div className="text-6xl mb-4">⚠️</div>
          <h1 className="text-2xl font-bold text-sage-400 mb-4">
            Configuración Requerida
          </h1>
          <p className="text-gray-600 mb-4">
            No se encontró el archivo de configuración{" "}
            <code className="bg-gray-100 px-2 py-1 rounded">.env</code>
          </p>
          <div className="text-left bg-gray-50 p-4 rounded-lg mb-4">
            <p className="text-sm font-semibold mb-2">Pasos para configurar:</p>
            <ol className="text-sm text-gray-700 space-y-1 list-decimal list-inside">
              <li>
                Crea un archivo <code>.env</code> en la carpeta{" "}
                <code>frontend/</code>
              </li>
              <li>
                Copia el contenido de <code>.env.example</code>
              </li>
              <li>Agrega tus credenciales de Firebase</li>
              <li>Reinicia el servidor de desarrollo</li>
            </ol>
          </div>
          <p className="text-xs text-gray-500">
            Consulta <code>frontend/QUICKSTART.md</code> para más detalles
          </p>
        </div>
      </div>
    );
  }

  return (
    <Provider store={store}>
      <Router>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/chat"
            element={
              <ProtectedRoute>
                <ChatPage />
              </ProtectedRoute>
            }
          />
          <Route path="/" element={<Navigate to="/login" replace />} />
        </Routes>
      </Router>
    </Provider>
  );
}

export default App;
