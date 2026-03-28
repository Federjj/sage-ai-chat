import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Leaf, Eye, EyeOff } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useIsMobile } from "../hooks/useIsMobile";

const RegisterForm = () => {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    birthDay: "",
    birthMonth: "",
    birthYear: "",
    gender: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [errorLocal, setErrorLocal] = useState("");
  const [dateError, setDateError] = useState("");

  const { register, loading } = useAuth();
  const isMobile = useIsMobile();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const isOver18 = (d, m, y) => {
    const dob = new Date(Number(y), Number(m) - 1, Number(d));
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const mDiff = today.getMonth() - dob.getMonth();
    if (mDiff < 0 || (mDiff === 0 && today.getDate() < dob.getDate())) {
      age--;
    }
    return age >= 18;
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

    // Validar fecha de nacimiento
    const { birthDay, birthMonth, birthYear } = formData;
    if (!birthDay || !birthMonth || !birthYear) {
      setErrorLocal("Por favor completa la fecha de nacimiento");
      return;
    }
    if (!isOver18(birthDay, birthMonth, birthYear)) {
      setErrorLocal("Debes ser mayor de 18 años para registrarte");
      return;
    }
    const birthDate = `${birthYear}-${birthMonth.padStart(2, "0")}-${birthDay.padStart(2, "0")}`;

    const userData = {
      name: formData.name,
      birth_date: birthDate,
      gender: formData.gender,
    };

    const result = await register(formData.email, formData.password, userData);
    if (result.success) {
      navigate("/chat");
    } else {
      setErrorLocal(result.error || "Error al registrarse");
    }
  };

  const dateValue =
    formData.birthYear && formData.birthMonth && formData.birthDay
      ? `${formData.birthYear}-${formData.birthMonth.padStart(2, "0")}-${formData.birthDay.padStart(2, "0")}`
      : "";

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
          <h1 className="text-2xl font-bold text-foreground tracking-tight">
            Crear cuenta
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Únete a SAGE</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="glass rounded-3xl p-6 space-y-3.5"
        >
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Selector de fecha de nacimiento */}
            <div className="flex flex-col gap-2">
              <label className="text-xs text-muted-foreground font-medium">
                Fecha de nacimiento
              </label>
              {isMobile ? (
                <input
                  type="date"
                  value={dateValue}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value) {
                      const [y, m, d] = value.split("-");
                      setFormData({
                        ...formData,
                        birthYear: y,
                        birthMonth: m,
                        birthDay: d,
                      });
                    } else {
                      // Si el usuario borra la fecha, limpiar campos
                      setFormData({
                        ...formData,
                        birthYear: "",
                        birthMonth: "",
                        birthDay: "",
                      });
                    }
                  }}
                  className="w-full px-4 py-3 rounded-xl bg-muted/50 border border-border/50 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-sage-300/50 focus:border-sage-300/30 caret-[#2E7A63] transition-all duration-200 liquid-glass-hover"
                />
              ) : (
                <div className="flex gap-2 items-center justify-center glass p-3 rounded-2xl shadow-sm">
                  <input
                    name="birthDay"
                    value={formData.birthDay}
                    onChange={handleChange}
                    placeholder="DD"
                    maxLength={2}
                    className="w-14 text-center glass rounded-lg text-base font-semibold p-2 border-transparent focus:ring-sage-400 focus:outline-none focus:ring-2 focus:ring-sage-300"
                  />
                  <span className="text-sage-400 font-bold text-lg">/</span>
                  <input
                    name="birthMonth"
                    value={formData.birthMonth}
                    onChange={handleChange}
                    placeholder="MM"
                    maxLength={2}
                    className="w-14 text-center glass rounded-lg text-base font-semibold p-2 border-transparent focus:ring-sage-400 focus:outline-none focus:ring-2 focus:ring-sage-300"
                  />
                  <span className="text-sage-400 font-bold text-lg">/</span>
                  <input
                    name="birthYear"
                    value={formData.birthYear}
                    onChange={handleChange}
                    placeholder="AAAA"
                    maxLength={4}
                    className="w-20 text-center glass rounded-lg text-base font-semibold p-2 border-transparent focus:ring-sage-400 focus:outline-none focus:ring-2 focus:ring-sage-300"
                  />
                </div>
              )}
              {dateError && (
                <p className="text-xs text-red-500 font-medium">{dateError}</p>
              )}
            </div>
            {/* Género */}
            <div className="flex flex-col gap-2">
              <label className="text-xs text-muted-foreground font-medium">
                Género
              </label>
              <select
                name="gender"
                value={formData.gender}
                onChange={handleChange}
                required
                className="w-full px-4 py-3 rounded-xl bg-muted/50 border border-border/50 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-sage-300/50 focus:border-sage-300/30 caret-[#2E7A63] transition-all duration-200 liquid-glass-hover appearance-none"
              >
                <option value="">Seleccionar</option>
                <option value="masculino">Masculino</option>
                <option value="femenino">Femenino</option>
                <option value="otro">Otro</option>
                <option value="prefiero_no_decir">Prefiero no decir</option>
              </select>
            </div>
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
              {showPassword ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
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
            whileHover={
              !loading
                ? {
                    scale: 1.02,
                    boxShadow: "0 8px 25px hsl(158 40% 40% / 0.4)",
                  }
                : undefined
            }
            whileTap={!loading ? { scale: 0.97 } : undefined}
          >
            {loading ? "Registrando..." : "Registrarse"}
          </motion.button>
        </form>

        <p className="text-center text-xs text-muted-foreground mt-5">
          ¿Ya tienes cuenta?{" "}
          <Link
            to="/login"
            className="text-sage-400 hover:text-sage-500 font-medium transition-colors"
          >
            Inicia sesión
          </Link>
        </p>
      </motion.div>
    </div>
  );
};

export default RegisterForm;
