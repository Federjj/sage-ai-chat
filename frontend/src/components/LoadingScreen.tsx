import { motion } from "framer-motion";

const LoadingScreen = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background relative overflow-hidden">
      {/* Nebula blobs */}
      <div className="absolute inset-0 overflow-hidden">
        <div
          className="nebula-blob absolute w-72 h-72 opacity-40"
          style={{
            background: "radial-gradient(circle, hsl(155 30% 81% / 0.6), hsl(158 40% 40% / 0.2), transparent)",
            top: "20%",
            left: "15%",
          }}
        />
        <div
          className="nebula-blob-2 absolute w-96 h-96 opacity-30"
          style={{
            background: "radial-gradient(circle, hsl(158 32% 48% / 0.5), hsl(155 30% 69% / 0.2), transparent)",
            top: "40%",
            right: "10%",
          }}
        />
        <div
          className="nebula-blob-3 absolute w-64 h-64 opacity-35"
          style={{
            background: "radial-gradient(circle, hsl(158 45% 33% / 0.4), hsl(155 30% 57% / 0.15), transparent)",
            bottom: "15%",
            left: "40%",
          }}
        />
        <div
          className="nebula-blob absolute w-48 h-48 opacity-20"
          style={{
            background: "radial-gradient(circle, hsl(155 30% 81% / 0.8), transparent)",
            top: "10%",
            right: "30%",
            animationDelay: "-3s",
          }}
        />
      </div>

      {/* Center content */}
      <motion.div
        className="relative z-10 text-center"
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      >
        {/* Glowing orb */}
        <motion.div
          className="w-20 h-20 mx-auto mb-6 rounded-full relative"
          style={{
            background: "radial-gradient(circle at 35% 35%, hsl(155 30% 81%), hsl(158 40% 40%), hsl(158 45% 33%))",
            boxShadow: "0 0 60px hsl(158 40% 40% / 0.4), 0 0 120px hsl(155 30% 69% / 0.2)",
          }}
          animate={{
            scale: [1, 1.08, 1],
            boxShadow: [
              "0 0 60px hsl(158 40% 40% / 0.4), 0 0 120px hsl(155 30% 69% / 0.2)",
              "0 0 80px hsl(158 40% 40% / 0.6), 0 0 150px hsl(155 30% 69% / 0.3)",
              "0 0 60px hsl(158 40% 40% / 0.4), 0 0 120px hsl(155 30% 69% / 0.2)",
            ],
          }}
          transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
        />

        <motion.h2
          className="text-2xl font-semibold text-foreground tracking-tight"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          SAGE
        </motion.h2>
        <motion.p
          className="text-muted-foreground text-sm mt-1"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          Preparando todo para ti...
        </motion.p>
      </motion.div>
    </div>
  );
};

export default LoadingScreen;
