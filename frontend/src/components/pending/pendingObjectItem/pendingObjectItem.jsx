import { useState, useEffect } from "react";
import "./pendingObjectItem.css";
import PendingObjectDetailsModal from "../pendingObjectDetailsModal/pendingObjectDetailsModal";
import ProtectedPhoto from "../../protectedPhoto/protectedPhoto";

function formatCategory(category = "") {
  const text = category.replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// devuelve el tiempo restante como "1 h 23 min", o null si ya pasaron las 2 horas
function getTimeLeft(iso, now) {
  if (!iso) return null;
  const remaining = new Date(iso).getTime() - now;
  if (remaining <= 0) return null;

  const totalMinutes = Math.ceil(remaining / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) return `${minutes} min`;
  return `${hours} h ${minutes} min`;
}

export default function PendingObjectItem({
  object,
  onUpdated,
  onApprovalNotice,
}) {
  const [now, setNow] = useState(() => Date.now());
  const [isOpen, setIsOpen] = useState(false);

  // actualiza la hora actual cada 30 segundos
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const category = formatCategory(object.categoria);
  const timeLeft = getTimeLeft(object.horaLimite, now);
  const deadline = object.horaLimite
    ? new Date(object.horaLimite).toLocaleTimeString("es-CL", {
        timeZone: "America/Santiago",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  function openDetails() {
    setIsOpen(true);
  }

  function closeDetails() {
    setIsOpen(false);
  }

  return (
    <li
      className="card"
      role="button"
      onClick={openDetails}
    >
      <div className="card__media">
        {object.fotos?.[0] ? (
          <ProtectedPhoto
            objectId={object.id}
            photoId={object.fotos[0].id}
            alt={category}
          />
        ) : (
          <span className="card__placeholder">Sin foto</span>
        )}
        {object.fotos?.length > 1 && (
          <span className="card__count">{object.fotos.length} fotos</span>
        )}
      </div>
      <div className="card__body">
        <div className="card__header">
          <h2 className="card__title">{category}</h2>
          <span className="card__timer">
            {timeLeft
              ? `Quedan ${timeLeft} · Vence a las ${deadline}`
              : `Plazo vencido${deadline ? ` · Venció a las ${deadline}` : ""}`}
          </span>
        </div>
        <p className="card__text">{object.descripcion}</p>
        <p className="card__meta">{object.lugarHallazgo}</p>
      </div>
      {isOpen && (
        <PendingObjectDetailsModal
          object={object}
          onClose={closeDetails}
          onSaved={onUpdated}
          onApprovalNotice={onApprovalNotice}
        />
      )}
    </li>
  );
}
