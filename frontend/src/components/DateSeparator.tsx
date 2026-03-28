import { motion } from "framer-motion";

interface DateSeparatorProps {
  date: Date;
}

const getLabel = (dateInput: Date | string): string => {
  const date = new Date(dateInput);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.floor((today.getTime() - target.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return "Hoy";
  if (diffDays === 1) return "Ayer";
  if (diffDays < 7) {
    const days = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
    return days[date.getDay()];
  }
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
};

const DateSeparator = ({ date }: { date: Date | string }) => {
  return (
    <motion.div
      className="flex justify-center my-3"
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
    >
      <span className="glass px-4 py-1 rounded-full text-[0.65rem] font-medium text-muted-foreground/80 shadow-sm">
        {getLabel(date)}
      </span>
    </motion.div>
  );
};

export default DateSeparator;
