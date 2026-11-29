import { useState} from "react";
import "./userObjectItem.css";
import UserObjectDetailsModal from "../userObjectDetailsModal/userObjectDetailsModal";

function formatCategory(category = "") {
  const text = category.replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export default function UserObjectItem({ object }) {
  const [isOpen, setIsOpen] = useState(false);

  const category = formatCategory(object.categoria);

  function openDetails() {
    setIsOpen(true);
  }

  function closeDetails() {
    setIsOpen(false);
  }

  return (
    <li className="card" role="button" onClick={openDetails}>
      <div className="card__body">
        <div className="card__header">
          <h2 className="card__title">{category}</h2>
        </div>
        <p className="card__text">{object.descripcion}</p>
        <p className="card__meta">{object.lugarHallazgo}</p>
      </div>
      {isOpen && (
        <UserObjectDetailsModal
          object={object}
          onClose={closeDetails}
        />
      )}
    </li>
  );
}
