import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, User, Pencil, Mail, Lock, Trash2, Camera, Star, Check } from "lucide-react";
import { useIsMobile } from "../hooks/useIsMobile";
import { useProfileImage } from "../hooks/useProfileImage";
import { useAuth } from "../hooks/useAuth";
import profileImageService from "../services/profileImageService";
import authService from "../services/authService";

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const ProfileModal = ({ isOpen, onClose }: ProfileModalProps) => {
  const isMobile = useIsMobile();
  const { user, userProfile } = useAuth();
  const userId = user?.uid;


  const [activeTab, setActiveTab] = useState<"perfil" | "cuenta" | "privacidad">("perfil");

  // Perfil State
  const { profileImage, setProfileImage } = useProfileImage();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Vista previa inmediata con data URL
    const reader = new FileReader();
    reader.onload = (ev) => {
      setProfileImage(ev.target?.result as string);
    };
    reader.readAsDataURL(file);

    // Si hay usuario autenticado, subir a Firebase Storage
    if (userId) {
      try {
        const downloadURL = await profileImageService.uploadProfileImage(userId, file);
        // Reemplazar la data URL con la URL de Firebase
        setProfileImage(downloadURL);
        // Forzar recarga del perfil desde backend para asegurar consistencia
        const updatedProfile = await authService.getUserProfile(userId);
        if (updatedProfile?.profile_image_url) {
          setProfileImage(updatedProfile.profile_image_url);
        }
      } catch (error) {
        console.error('Error subiendo imagen:', error);
        // Podríamos mostrar un mensaje de error al usuario
        // Por ahora, solo dejamos la data URL en caché
      }
    }
  };

  const [name, setName] = useState("Federico García");
  const [isEditingName, setIsEditingName] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const handleNameSave = async () => {
    if (!userId) return;
    try {
      await authService.updateUserProfile(userId, { name });
      setIsEditingName(false);
    } catch (error) {
      console.error('Error actualizando nombre:', error);
      // Podríamos mostrar un mensaje de error al usuario
    }
  };

  const handleGenderSelect = async (selectedGender: string) => {
    if (!userId) return;
    try {
      await authService.updateUserProfile(userId, { gender: selectedGender });
      setGender(selectedGender);
      setIsEditingGender(false);
    } catch (error) {
      console.error('Error actualizando género:', error);
      // Podríamos mostrar un mensaje de error al usuario
    }
  };

  const [day, setDay] = useState("15");
  const [month, setMonth] = useState("08");
  const [year, setYear] = useState("2000");
  const [isEditingDob, setIsEditingDob] = useState(false);
  const [dobError, setDobError] = useState("");
  const [editingDay, setEditingDay] = useState(day);
  const [editingMonth, setEditingMonth] = useState(month);
  const [editingYear, setEditingYear] = useState(year);

  // Sincronizar valores de edición cuando se active el popup
  useEffect(() => {
    if (isEditingDob) {
      setEditingDay(day);
      setEditingMonth(month);
      setEditingYear(year);
    }
  }, [isEditingDob, day, month, year]);

  const [gender, setGender] = useState("Masculino");
  const [isEditingGender, setIsEditingGender] = useState(false);

  // Cuenta State
  const [email, setEmail] = useState("federico@universidad.edu");
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [pendingEmail, setPendingEmail] = useState("");
  const [showEmailConfirm, setShowEmailConfirm] = useState(false);
  const emailInputRef = useRef<HTMLInputElement>(null);

  const [showPwdFlow, setShowPwdFlow] = useState<0 | 1 | 2>(0);
  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");

  const [showDeleteFlow, setShowDeleteFlow] = useState<0 | 1 | 2>(0);
  const [deleteReason, setDeleteReason] = useState("");
  const [rating, setRating] = useState(0);

  // Privacidad State
  const [shareData, setShareData] = useState(true);

  // Cargar perfil del usuario desde el backend
  useEffect(() => {
    if (isOpen && userId) {
      // Si ya tenemos el perfil en Redux y corresponde al mismo usuario, usarlo
      if (userProfile && userProfile.user_id === userId) {
        if (userProfile.name) setName(userProfile.name);
        if (userProfile.gender) setGender(userProfile.gender);
        if (userProfile.birth_date) {
          const [y, m, d] = userProfile.birth_date.split('-');
          if (y && m && d) {
            setYear(y);
            setMonth(m.padStart(2, '0'));
            setDay(d.padStart(2, '0'));
          }
        }
        if (userProfile.email) setEmail(userProfile.email);
        if (userProfile.profile_image_url) {
          setProfileImage(userProfile.profile_image_url);
        }
        // No es necesario llamar al backend porque ya tenemos los datos
        return;
      }

      // Si no tenemos perfil en Redux o no coincide, cargar desde el backend
      const loadProfile = async () => {
        try {
          const profile = await authService.getUserProfile(userId);
          if (profile) {
            // Actualizar nombre
            if (profile.name) setName(profile.name);
            // Actualizar género
            if (profile.gender) setGender(profile.gender);
            // Actualizar fecha de nacimiento (formato YYYY-MM-DD)
            if (profile.birth_date) {
              const [y, m, d] = profile.birth_date.split('-');
              if (y && m && d) {
                setYear(y);
                setMonth(m.padStart(2, '0'));
                setDay(d.padStart(2, '0'));
              }
            }
            // Actualizar email
            if (profile.email) setEmail(profile.email);
            // Actualizar imagen de perfil si existe URL
            if (profile.profile_image_url) {
              setProfileImage(profile.profile_image_url);
            }
          }
        } catch (error) {
          console.error('Error cargando perfil:', error);
        }
      };
      loadProfile();
    }
  }, [isOpen, userId, userProfile, setProfileImage, setName, setGender, setYear, setMonth, setDay, setEmail]);

  // Autofocus handlers
  useEffect(() => {
    if (isEditingName && nameInputRef.current) nameInputRef.current.focus();
  }, [isEditingName]);

  useEffect(() => {
    if (isEditingEmail && emailInputRef.current) emailInputRef.current.focus();
  }, [isEditingEmail]);

  // Validar Edad
  const isOver18 = (d: string, m: string, y: string) => {
    const dob = new Date(Number(y), Number(m) - 1, Number(d));
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const mDiff = today.getMonth() - dob.getMonth();
    if (mDiff < 0 || (mDiff === 0 && today.getDate() < dob.getDate())) {
      age--;
    }
    return age >= 18;
  };

  const handleDobSave = async () => {
    if (!editingDay || !editingMonth || !editingYear) {
      setDobError("Por favor completa los tres campos.");
      return;
    }
    if (!isOver18(editingDay, editingMonth, editingYear)) {
      setDobError("Debes ser mayor de 18 años.");
      return;
    }
    if (!userId) {
      setDobError("Usuario no identificado.");
      return;
    }
    try {
      const birth_date = `${editingYear}-${editingMonth.padStart(2, '0')}-${editingDay.padStart(2, '0')}`;
      await authService.updateUserProfile(userId, { birth_date });
      // Actualizar los estados globales
      setDay(editingDay);
      setMonth(editingMonth);
      setYear(editingYear);
      setDobError("");
      setIsEditingDob(false);
    } catch (error) {
      console.error('Error actualizando fecha de nacimiento:', error);
      setDobError("Error al guardar la fecha. Intenta nuevamente.");
    }
  };

  const handleEmailBlurOrEnter = () => {
    if (pendingEmail && pendingEmail !== email) {
      setShowEmailConfirm(true);
      setIsEditingEmail(false);
    } else {
      setIsEditingEmail(false);
      setPendingEmail(email);
    }
  };

  const confirmEmailChange = async () => {
    if (!userId) {
      // No hay usuario identificado, no se puede guardar
      setShowEmailConfirm(false);
      return;
    }
    try {
      await authService.updateUserProfile(userId, { email: pendingEmail });
      setEmail(pendingEmail);
      setShowEmailConfirm(false);
    } catch (error) {
      console.error('Error actualizando email:', error);
      // Podríamos mostrar un mensaje de error, pero por ahora solo cancelamos
      setShowEmailConfirm(false);
      // Podríamos revertir pendingEmail a email anterior
      setPendingEmail(email);
    }
  };

  const cancelEmailChange = () => {
    setPendingEmail(email);
    setShowEmailConfirm(false);
  };

  const handleLogoutDelete = () => {
    window.location.href = "/login";
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/30 backdrop-blur-sm"
          onClick={onClose}
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ type: "spring", stiffness: 350, damping: 25 }}
          className="relative w-full max-w-md dropdown-glass shadow-2xl rounded-[2rem] border-white/20 overflow-hidden flex flex-col max-h-[85vh]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between p-5 border-b border-white/20">
            <h2 className="text-xl font-bold text-foreground tracking-tight">Tu Perfil</h2>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full flex items-center justify-center glass liquid-glass-hover"
            >
              <X className="w-4 h-4 text-foreground" />
            </button>
          </div>

          {/* Tabs */}
          <div className="flex px-2 pt-2 gap-1 border-b border-white/20">
            {(["perfil", "cuenta", "privacidad"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 pb-3 pt-2 text-sm font-medium capitalize transition-colors relative ${activeTab === tab ? "text-sage-500" : "text-muted-foreground hover:text-foreground"
                  }`}
              >
                {tab}
                {activeTab === tab && (
                  <motion.div
                    layoutId="tab-indicator"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-sage-500 rounded-t-full"
                  />
                )}
              </button>
            ))}
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto px-6 py-6 custom-scrollbar relative">
            <AnimatePresence mode="wait">
              {activeTab === "perfil" && (
                <motion.div
                  key="perfil"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  className="space-y-6"
                >
                  {/* Foto de Perfil */}
                  <div className="flex flex-col items-center">
                    <div className="relative">
                      <div className="w-24 h-24 rounded-full bg-gradient-to-br from-sage-200 to-sage-400 flex items-center justify-center shadow-lg border-2 border-white/50 overflow-hidden liquid-glass-hover">
                        {profileImage ? (
                          <img src={profileImage} alt="Perfil" className="w-full h-full object-cover" />
                        ) : (
                          <User className="w-10 h-10 text-primary-foreground" />
                        )}
                      </div>
                      <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 z-10">
                        <button
                          onClick={() => fileInputRef.current?.click()}
                          className="px-3 py-1 glass px-3 py-1 rounded-full shadow-md liquid-glass-hover flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-foreground"
                        >
                          <Camera className="w-3 h-3" />
                          Editar
                        </button>
                      </div>
                      <input
                        type="file"
                        accept="image/*"
                        ref={fileInputRef}
                        onChange={handleImageChange}
                        className="hidden"
                      />
                    </div>
                  </div>

                  {/* Nombre */}
                  <div className="space-y-1 mt-4">
                    <label className="text-xs font-medium text-muted-foreground">Nombre</label>
                    <div className="flex items-center justify-between p-3 rounded-2xl glass shadow-sm min-h-[50px]">
                      {isEditingName ? (
                        <div className="flex-1 flex gap-2 items-center">
                          <input
                            ref={nameInputRef}
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleNameSave();
                            }}
                            className="flex-1 bg-transparent border-none text-foreground text-sm font-medium focus:outline-none w-full"
                          />
                          <button onClick={handleNameSave} className="px-3 py-1.5 glass rounded-xl shadow-sm liquid-glass-hover text-xs font-semibold text-foreground ml-2">
                            Guardar
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className="text-sm font-medium text-foreground">{name}</span>
                          <button
                            onClick={() => setIsEditingName(true)}
                            className="w-7 h-7 rounded-full glass shadow-sm liquid-glass-hover flex items-center justify-center"
                          >
                            <Pencil className="w-3.5 h-3.5 text-sage-500" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Fecha de Nacimiento */}
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Fecha de Nacimiento</label>
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between p-3 rounded-2xl glass shadow-sm min-h-[50px]">
                        <span className="text-sm font-medium text-foreground">{day}/{month}/{year}</span>
                        <button
                          onClick={() => {
                            setIsEditingDob(true);
                            setDobError("");
                          }}
                          className="w-7 h-7 rounded-full glass shadow-sm liquid-glass-hover flex items-center justify-center"
                        >
                          <Pencil className="w-3.5 h-3.5 text-sage-500" />
                        </button>
                      </div>
                      {dobError && <p className="text-xs text-destructive px-2 mt-1">{dobError}</p>}
                    </div>
                  </div>

                  {/* Género */}
                  <div className="space-y-1 relative">
                    <label className="text-xs font-medium text-muted-foreground">Género</label>
                    <div className="flex items-center justify-between p-3 rounded-2xl glass shadow-sm min-h-[50px]">
                      <span className="text-sm font-medium text-foreground">{gender}</span>
                      <button
                        onClick={() => setIsEditingGender(true)}
                        className="w-7 h-7 rounded-full glass shadow-sm liquid-glass-hover flex items-center justify-center"
                      >
                        <Pencil className="w-3.5 h-3.5 text-sage-500" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === "cuenta" && (
                <motion.div
                  key="cuenta"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  className="space-y-6"
                >
                  {/* Correo */}
                  <div className="space-y-1 relative">
                    <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" /> Correo Electrónico</label>
                    <div className="flex items-center justify-between p-3 rounded-2xl glass shadow-sm min-h-[50px]">
                      {isEditingEmail ? (
                        <div className="flex-1 flex gap-2 items-center">
                          <input
                            ref={emailInputRef}
                            value={pendingEmail}
                            onChange={(e) => setPendingEmail(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleEmailBlurOrEnter();
                            }}
                            className="flex-1 bg-transparent border-none text-foreground text-sm font-medium focus:outline-none w-full"
                          />
                          <button onClick={handleEmailBlurOrEnter} onMouseDown={(e) => e.preventDefault()} className="px-3 py-1.5 glass rounded-xl shadow-sm liquid-glass-hover text-xs font-semibold text-foreground flex-shrink-0">
                            Guardar
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className="text-sm font-medium text-foreground truncate">{email}</span>
                          <button
                            onClick={() => {
                              setPendingEmail(email);
                              setIsEditingEmail(true);
                            }}
                            className="w-7 h-7 rounded-full glass shadow-sm liquid-glass-hover flex items-center justify-center flex-shrink-0"
                          >
                            <Pencil className="w-3.5 h-3.5 text-sage-500" />
                          </button>
                        </>
                      )}
                    </div>


                  </div>

                  {/* Contraseña */}
                  <div className="space-y-1 relative">
                    <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5"><Lock className="w-3.5 h-3.5" /> Contraseña</label>
                    <div className="flex items-center justify-between p-3 rounded-2xl glass shadow-sm min-h-[50px]">
                      <span className="text-xl leading-none font-black text-foreground tracking-widest translate-y-1">••••••••</span>
                      <button
                        onClick={() => setShowPwdFlow(1)}
                        className="w-7 h-7 rounded-full glass shadow-sm liquid-glass-hover flex items-center justify-center"
                      >
                        <Pencil className="w-3.5 h-3.5 text-sage-500" />
                      </button>
                    </div>


                  </div>

                  <div className="pt-8 pb-4 relative">
                    <button
                      onClick={() => setShowDeleteFlow(1)}
                      className="w-full py-4 rounded-2xl bg-[#88201B]/10 hover:bg-[#88201B]/20 text-[#88201B] font-bold text-sm shadow-sm backdrop-blur-xl backdrop-saturate-150 border border-[#88201B]/20 liquid-glass-hover"
                    >
                      Eliminar cuenta
                    </button>

                    {/* Sub-popup Eliminar Cuenta extraído al root del modal para efecto backdrop opaco */}
                  </div>
                </motion.div>
              )}

              {activeTab === "privacidad" && (
                <motion.div
                  key="privacidad"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  className="space-y-6"
                >
                  <div className="p-5 rounded-3xl glass shadow-sm flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-foreground">Compartir mis datos con SAGE AI</span>

                      {/* iOS Toggle Switch Liquid Glass */}
                      <button
                        onClick={() => setShareData(!shareData)}
                        className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors focus:outline-none shadow-inner border border-white/30 ${shareData ? "bg-sage-400" : "bg-black/10"
                          }`}
                      >
                        <span
                          className={`inline-block w-5 h-5 transform bg-white rounded-full transition-transform shadow-md border border-white/20 ${shareData ? "translate-x-6" : "translate-x-1"
                            }`}
                        />
                      </button>
                    </div>

                    <p className="text-xs text-muted-foreground leading-relaxed mt-1">
                      Usamos tus datos únicamente para brindarte respuestas personalizadas y detectar patrones anómalos para tu salud, nadie tiene acceso a tus datos más que nuestro modelo conversacional.
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>

        {/* POPUP DE GÉNERO INDEPENDIENTE */}
        <AnimatePresence>
          {isEditingGender && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/20 backdrop-blur-sm"
              onClick={() => setIsEditingGender(false)}
            >
              <motion.div
                initial={{ scale: 0.95, y: 10 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 10 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-xs dropdown-glass border-white/20 shadow-2xl rounded-3xl overflow-hidden flex flex-col"
              >
                {["Masculino", "Femenino", "Otro", "Prefiero no decir"].map((opt, idx, arr) => (
                  <button
                    key={opt}
                    onClick={() => handleGenderSelect(opt)}
                    className={`w-full text-center px-4 py-4 text-sm font-semibold transition-colors ${idx !== arr.length - 1 ? "border-b border-black/5" : ""
                      } ${gender === opt ? "bg-sage-300/20 text-sage-800" : "text-foreground hover:bg-black/5"
                      }`}
                  >
                    {opt}
                  </button>
                ))}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
        {/* POPUP DE FECHA DE NACIMIENTO INDEPENDIENTE */}
        <AnimatePresence>
          {isEditingDob && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/20 backdrop-blur-sm"
              onClick={() => setIsEditingDob(false)}
            >
              <motion.div
                initial={{ scale: 0.95, y: 10 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 10 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-sm dropdown-glass border-white/20 shadow-2xl rounded-3xl p-6 overflow-hidden flex flex-col gap-4"
              >
                <h3 className="text-base font-bold text-center text-foreground tracking-tight">Editar Fecha de Nacimiento</h3>

                {isMobile ? (
                  <div className="flex flex-col gap-3">
                    <input
                      type="date"
                      value={`${editingYear}-${editingMonth.padStart(2, "0")}-${editingDay.padStart(2, "0")}`}
                      onChange={(e) => {
                        const [y, m, d] = e.target.value.split('-');
                        if (y && m && d) {
                          setEditingYear(y);
                          setEditingMonth(m);
                          setEditingDay(d);
                        }
                      }}
                      className="w-full glass rounded-xl text-lg p-3 border border-white/40 shadow-sm focus:outline-none focus:ring-2 focus:ring-sage-300 text-foreground font-semibold uppercase tracking-wider block"
                    />
                  </div>
                ) : (
                  <div className="flex gap-2 items-center justify-center glass p-3 rounded-2xl shadow-sm">
                    <input
                      value={editingDay}
                      onChange={(e) => setEditingDay(e.target.value)}
                      placeholder="DD"
                      className="w-14 text-center glass rounded-lg text-base font-semibold p-2 border-transparent focus:ring-sage-400 focus:outline-none focus:ring-2 focus:ring-sage-300"
                      maxLength={2}
                    />
                    <span className="text-sage-400 font-bold text-lg">/</span>
                    <input
                      value={editingMonth}
                      onChange={(e) => setEditingMonth(e.target.value)}
                      placeholder="MM"
                      className="w-14 text-center glass rounded-lg text-base font-semibold p-2 border-transparent focus:ring-sage-400 focus:outline-none focus:ring-2 focus:ring-sage-300"
                      maxLength={2}
                    />
                    <span className="text-sage-400 font-bold text-lg">/</span>
                    <input
                      value={editingYear}
                      onChange={(e) => setEditingYear(e.target.value)}
                      placeholder="AAAA"
                      className="w-20 text-center glass rounded-lg text-base font-semibold p-2 border-transparent focus:ring-sage-400 focus:outline-none focus:ring-2 focus:ring-sage-300"
                      maxLength={4}
                    />
                  </div>
                )}

                {dobError && <p className="text-xs text-center text-red-500 font-medium">{dobError}</p>}

                <div className="flex gap-2 mt-2">
                  <button onClick={handleDobSave} className="flex-1 py-3 text-sm font-semibold bg-sage-400 text-white rounded-xl shadow-sm liquid-glass-hover">
                    Guardar Cambios
                  </button>
                  <button onClick={() => setIsEditingDob(false)} className="flex-1 py-3 text-sm font-semibold glass text-foreground rounded-xl liquid-glass-hover">
                    Cancelar
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
        {/* POPUP DE CONFIRMACIÓN DE CORREO INDEPENDIENTE */}
        <AnimatePresence>
          {showEmailConfirm && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/20 backdrop-blur-sm"
              onClick={() => setShowEmailConfirm(false)}
            >
              <motion.div
                initial={{ scale: 0.95, y: 10 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 10 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-sm dropdown-glass border-white/20 shadow-2xl rounded-3xl p-6 overflow-hidden flex flex-col gap-4 text-center"
              >
                <div className="space-y-2">
                  <h3 className="text-base font-bold text-foreground tracking-tight">Cambiar Correo</h3>
                  <p className="text-sm text-foreground font-medium">
                    <span className="font-bold text-sage-600 block text-lg my-1">{pendingEmail}</span> será tu nueva dirección.
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Nota: Asegúrate de tener acceso a este correo.
                  </p>
                </div>
                <div className="flex gap-2 mt-2">
                  <button onClick={confirmEmailChange} className="flex-1 py-3 text-sm font-semibold bg-sage-400 text-white rounded-xl shadow-sm liquid-glass-hover">
                    Aceptar
                  </button>
                  <button onClick={cancelEmailChange} className="flex-1 py-3 text-sm font-semibold glass text-foreground rounded-xl liquid-glass-hover">
                    Cancelar
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* POPUP DE CONTRASEÑA INDEPENDIENTE */}
        <AnimatePresence>
          {showPwdFlow > 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/20 backdrop-blur-sm"
              onClick={() => setShowPwdFlow(0)}
            >
              <motion.div
                initial={{ scale: 0.95, y: 10 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 10 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-sm dropdown-glass border-white/20 shadow-2xl rounded-3xl p-6 overflow-hidden flex flex-col gap-0"
              >
                {showPwdFlow === 1 ? (
                  <div className="space-y-4">
                    <h3 className="text-base font-bold text-center text-foreground tracking-tight mb-2">Ingresa tu contraseña actual</h3>
                    <div>
                      <input
                        type="password"
                        value={currentPwd}
                        onChange={(e) => setCurrentPwd(e.target.value)}
                        placeholder="Contraseña actual"
                        className="w-full glass rounded-xl text-base p-3 border border-white/40 shadow-sm focus:outline-none focus:ring-2 focus:ring-sage-300 text-foreground font-medium"
                      />
                    </div>
                    <div className="flex gap-2 pt-2">
                      <button onClick={() => setShowPwdFlow(2)} className="flex-1 py-3 text-sm font-semibold bg-sage-400 text-white rounded-xl shadow-sm liquid-glass-hover">Continuar</button>
                      <button onClick={() => setShowPwdFlow(0)} className="flex-1 py-3 text-sm font-semibold glass text-foreground rounded-xl liquid-glass-hover">Cancelar</button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <h3 className="text-base font-bold text-center text-foreground tracking-tight mb-2">Cambiar contraseña</h3>
                    <div className="space-y-3">
                      <input
                        type="password"
                        value={newPwd}
                        onChange={(e) => setNewPwd(e.target.value)}
                        placeholder="Nueva contraseña"
                        className="w-full glass rounded-xl text-base p-3 border border-white/40 shadow-sm focus:outline-none focus:ring-2 focus:ring-sage-300 text-foreground font-medium"
                      />
                      <input
                        type="password"
                        value={confirmPwd}
                        onChange={(e) => setConfirmPwd(e.target.value)}
                        placeholder="Confirmar contraseña"
                        className="w-full glass rounded-xl text-base p-3 border border-white/40 shadow-sm focus:outline-none focus:ring-2 focus:ring-sage-300 text-foreground font-medium"
                      />
                    </div>
                    <div className="flex gap-2 pt-2">
                      <button onClick={() => { setShowPwdFlow(0); setCurrentPwd(""); setNewPwd(""); setConfirmPwd(""); }} className="flex-1 py-3 text-sm font-semibold bg-sage-400 text-white rounded-xl shadow-sm liquid-glass-hover">Guardar</button>
                      <button onClick={() => setShowPwdFlow(0)} className="flex-1 py-3 text-sm font-semibold glass text-foreground rounded-xl liquid-glass-hover">Cancelar</button>
                    </div>
                  </div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* POPUP DE ELIMINAR CUENTA INDEPENDIENTE */}
        <AnimatePresence>
          {showDeleteFlow > 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/40 backdrop-blur-xl"
              onClick={() => setShowDeleteFlow(0)}
            >
              <motion.div
                initial={{ scale: 0.95, y: 10 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 10 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-sm bg-[#88201B]/20 backdrop-blur-3xl backdrop-saturate-200 border border-[#88201B]/40 shadow-2xl rounded-3xl p-6 overflow-hidden flex flex-col justify-center gap-2"
              >
                {showDeleteFlow === 1 ? (
                  <div className="text-center space-y-4">
                    <div className="w-12 h-12 bg-[#88201B]/20 text-[#88201B] flex items-center justify-center rounded-full mx-auto backdrop-blur-xl backdrop-saturate-150 shadow-inner border border-[#88201B]/30">
                      <Trash2 className="w-6 h-6" />
                    </div>
                    <h3 className="font-bold text-white">Eliminar cuenta</h3>
                    <p className="text-sm text-white/90 leading-relaxed px-2 font-medium">
                      Esta acción eliminará tu cuenta definitivamente, ¿quieres continuar?
                    </p>
                    <div className="flex flex-col gap-2 mt-4">
                      <button onClick={() => setShowDeleteFlow(2)} className="w-full py-3 text-sm font-bold bg-[#88201B] text-white rounded-xl shadow-md border border-white/20 liquid-glass-hover">
                        Aceptar
                      </button>
                      <button onClick={() => setShowDeleteFlow(0)} className="w-full py-3 text-sm font-semibold glass text-white rounded-xl liquid-glass-hover">
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <h3 className="font-bold text-white text-center">Lamentamos que te vayas</h3>
                    <div>
                      <label className="text-xs font-bold text-white/80 mb-1 block">Cuéntanos el motivo</label>
                      <textarea
                        value={deleteReason}
                        onChange={(e) => setDeleteReason(e.target.value)}
                        className="w-full glass rounded-xl p-3 border border-white/20 text-sm focus:outline-none focus:ring-2 focus:ring-white/50 text-white placeholder:text-white/50 min-h-[80px] resize-none border-t-white/30 border-l-white/30"
                        placeholder="Tu opinión nos ayuda a mejorar..."
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-white/80 text-center block">Valóranos según tu experiencia</label>
                      <div className="flex justify-center gap-2 pb-2">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            onClick={() => setRating(star)}
                            className="hover:scale-110 active:scale-90 transition-transform"
                          >
                            <Star className={`w-8 h-8 ${rating >= star ? 'fill-yellow-400 text-yellow-400 drop-shadow-md' : 'text-white/30'}`} />
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={handleLogoutDelete} className="flex-1 py-3 text-sm font-bold bg-[#88201B] text-white rounded-xl shadow-md border border-white/20 liquid-glass-hover">Eliminar</button>
                      <button onClick={() => setShowDeleteFlow(0)} className="flex-1 py-3 text-sm font-semibold glass text-white rounded-xl liquid-glass-hover">Cancelar</button>
                    </div>
                  </div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </AnimatePresence>
  );
};

export default ProfileModal;
