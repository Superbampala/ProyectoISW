import { useApprovedObjects } from "../../../hooks/useApprovedObjects";
import "./approvedObjectBoard.css";
import UserObjectItem from "../user/userObjectItem/userObjectItem";
import AdminObjectItem from "../admin/adminObjectItem/adminObjectItem";
import { BackIcon } from "../../icons/icons";
import ObjectFilters from "../../objectFilters/objectFilters";

export default function ApprovedObjectsBoard({
  userRole,
  onBack = () => {},
}) {
  const { objects, loading, error, refetch, goToPage, pagination, filters, applyFilters } =
    useApprovedObjects(userRole);

  return (
    <div className="board">
      <header className="board__header">
        <button className="board__back" onClick={onBack} aria-label="Volver">
          <BackIcon />
        </button>
        <h1 className="board__heading">Listado de objetos perdidos</h1>
      </header>

      <main className="board__content">
        <ObjectFilters
          filters={filters}
          onApply={applyFilters}
        />

        {loading && <p className="board__state">Cargando...</p>}

        {error && (
          <div className="board__state">
            <p>{error}</p>
            <button className="board__button" onClick={refetch}>
              Reintentar
            </button>
          </div>
        )}

        {!loading && !error && objects.length === 0 && (
          <p className="board__state">No hay objetos perdidos</p>
        )}

        {!loading && !error && objects.length > 0 && (
          <>
            <ul className="board__grid">
              {objects.map((object) => (
                userRole === "USUARIO_UBB" ? (
                  <UserObjectItem key={object.id} object={object} />
                ) : (
                  <AdminObjectItem key={object.id} object={object} />
                )
              ))}
            </ul>
            <nav
              className="board__pagination"
              aria-label="Paginación de objetos aprobados"
            >
              <button
                className="board__button"
                onClick={() => goToPage(pagination.page - 1)}
                disabled={loading || pagination.page <= 1}
              >
                Anterior
              </button>
              <span>
                Página {pagination.page} de {pagination.totalPages}
              </span>
              <button
                className="board__button"
                onClick={() => goToPage(pagination.page + 1)}
                disabled={loading || pagination.page >= pagination.totalPages}
              >
                Siguiente
              </button>
            </nav>
          </>
        )}
      </main>
    </div>
  );
}
