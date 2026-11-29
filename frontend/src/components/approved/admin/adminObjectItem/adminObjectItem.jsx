import { useState} from "react";
import "./adminObjectItem.css";
import AdminObjectDetailsModal from "../adminObjectDetailsModal/adminObjectDetailsModal";
import ProtectedPhoto from "../../../protectedPhoto/protectedPhoto";

function formatCategory(category = "") {
  const text = category.replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export default function AdminObjectItem({ object, onUpdated }) {
  const [isOpen, setIsOpen] = useState(false);

  const category = formatCategory(object.categoria);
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
        </div>
        <p className="card__text">{object.descripcion}</p>
        <p className="card__meta">{object.lugarHallazgo}</p>
      </div>
      {isOpen && (
        <AdminObjectDetailsModal
          object={object}
          onClose={closeDetails}
          onSaved={onUpdated}
        />
      )}
    </li>
  );
}
