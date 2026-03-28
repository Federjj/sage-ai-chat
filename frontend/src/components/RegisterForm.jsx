import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Leaf, Eye, EyeOff } from "lucide-react";
import { useAuth } from "../hooks/useAuth";

const RegisterForm = () => {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    age: "",
    gender: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [errorLocal, setErrorLocal] = useState("");
  
  const { register, loading } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setErrorLocal("");

    if (formData.password !== formData.confirmPassword) {
      setErrorLocal("Las contraseñas no coinciden");
      return;
    }

    if (formData.password.length < 6) {
      setErrorLocal("La contraseña debe tener al menos 6 caracteres");
      return;
    }

    const userData = {
      name: formData.name,
      age: parseInt(formData.age),
      gender: formData.gender,
    };

    const result = await register(formData.email, formData.password, userData);
    if (result.success) {
      navigate("/chat");
    } else {
      setErrorLocal(result.error || "Error al registrarse");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background relative overflow-hidden px-4 py-12">
      {/* Nebula smoke background */}
      <div className="nebula-smoke">
        <div className="smoke-orb" />
        <div className="smoke-orb" />
        <div className="smoke-orb" />
        <div className="smoke-orb" />
        <div className="smoke-orb" />
      </div>

      <motion.div
        className="w-full max-w-sm relative z-10"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
      >
        <div className="text-center mb-6">
          <motion.div
            className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sage-300 to-sage-500 flex items-center justify-center mx-auto mb-3 shadow-lg liquid-glass-hover"
            style={{ boxShadow: "0 8px 30px hsl(158 40% 40% / 0.25)" }}
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
            whileHover={{ scale: 1.08, rotate: -5 }}
            whileTap={{ scale: 0.95 }}
          >
            <Leaf className="w-7 h-7 text-primary-foreground" />
          </motion.div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">Crear cuenta</h1>
          <p className="text-sm text-muted-foreground mt-1">Únete a SAGE</p>
        </div>

        <form onSubmit={handleSubmit} className="glass rounded-3xl p-6 space-y-3.5">
          {errorLocal && (
            <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm px-4 py-2 rounded-xl text-center">
              {errorLocal}
            </div>
          )}
          
          <input
            type="text"
            name="name"
            value={formData.name}
            onChange={handleChange}
            required
            placeholder="Nombre completo"
            className="w-full px-4 py-3 rounded-xl bg-muted/50 border border-border/50 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-sage-300/50 focus:border-sage-300/30 caret-[#2E7A63] transition-all duration-200 liquid-glass-hover"
          />
          <input
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            required
            placeholder="Correo electrónico"
            className="w-full px-4 py-3 rounded-xl bg-muted/50 border border-border/50 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-sage-300/50 focus:border-sage-300/30 caret-[#2E7A63] transition-all duration-200 liquid-glass-hover"
          />
          
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              name="age"
              value={formData.age}
              onChange={handleChange}
              required
              min="16"
              max="100"
              placeholder="Edad (ej. 20)"
              className="w-full px-4 py-3 rounded-xl bg-muted/50 border border-border/50 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-sage-300/50 focus:border-sage-300/30 caret-[#2E7A63] transition-all duration-200 liquid-glass-hover"
            />
            <select
              name="gender"
              value={formData.gender}
              onChange={handleChange}
              required
              className="w-full px-4 py-3 rounded-xl bg-muted/50 border border-border/50 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-sage-300/50 focus:border-sage-300/30 caret-[#2E7A63] transition-all duration-200 liquid-glass-hover appearance-none"
            >
              <option value="">Género</option>
              <option value="masculino">Masculino</option>
              <option value="femenino">Femenino</option>
              <option value="otro">Otro</option>
              <option value="prefiero_no_decir">Prefiero no decir</option>
            </select>
          </div>

          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              name="password"
              value={formData.password}
              onChange={handleChange}
              required
              placeholder="Contraseña (mín 6 car.)"
              className="w-full px-4 py-3 rounded-xl bg-muted/50 border border-border/50 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-sage-300/50 focus:border-sage-300/30 caret-[#2E7A63] transition-all duration-200 pr-11 liquid-glass-hover"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          
          <input
            type="password"
            name="confirmPassword"
            value={formData.confirmPassword}
            onChange={handleChange}
            required
            placeholder="Confirmar contraseña"
            className="w-full px-4 py-3 rounded-xl bg-muted/50 border border-border/50 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-sage-300/50 focus:border-sage-300/30 caret-[#2E7A63] transition-all duration-200 liquid-glass-hover"
          />

          <motion.button
            type="submit"
            disabled={loading}
            className="w-full py-3 mt-2 rounded-xl bg-gradient-to-r from-sage-400 to-sage-500 text-primary-foreground font-medium text-sm transition-all duration-300 disabled:opacity-50"
            style={{ boxShadow: "0 4px 15px hsl(158 40% 40% / 0.3)" }}
            whileHover={!loading ? { scale: 1.02, boxShadow: "0 8px 25px hsl(158 40% 40% / 0.4)" } : undefined}
            whileTap={!loading ? { scale: 0.97 } : undefined}
          >
            {loading ? "Registrando..." : "Registrarse"}
          </motion.button>
        </form>

        <p className="text-center text-xs text-muted-foreground mt-5">
          ¿Ya tienes cuenta?{" "}
          <Link to="/login" className="text-sage-400 hover:text-sage-500 font-medium transition-colors">
            Inicia sesión
          </Link>
        </p>
      </motion.div>
    </div>
  );
};

export default RegisterForm;
