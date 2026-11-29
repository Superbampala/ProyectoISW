import { useCallback, useEffect, useState } from "react";
import { API_URL, getAuthHeaders, getSession } from "../api/config";

export function usePendingObjects(userRole = getSession()?.usuario?.rol) {
  const [objects, setObjects] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 6,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({
    categoria: "",
    puntoId: "",
    desde: "",
    hasta: "",
  });
  const isUserScope = userRole === "USUARIO_UBB";

  const fetchPendingObjects = useCallback(
    async (signal, page = 1, activeFilters = filters) => {
      const safePage =
        Number.isInteger(Number(page)) && Number(page) > 0 ? Number(page) : 1;
      setLoading(true);
      setError(null);

      const baseEndpoint = isUserScope
        ? "/objects/pending/user"
        : "/objects/pending";
      const params = new URLSearchParams({
        page: String(safePage),
        limit: "6",
      });
      if (activeFilters.categoria)
        params.set("categoria", activeFilters.categoria);
      if (activeFilters.puntoId)
        params.set("puntoId", activeFilters.puntoId);
      if (activeFilters.desde) params.set("desde", activeFilters.desde);
      if (activeFilters.hasta) params.set("hasta", activeFilters.hasta);

      try {
        const response = await fetch(
          `${API_URL}${baseEndpoint}?${params.toString()}`,
          { signal, headers: getAuthHeaders() },
        );

        if (!response.ok) {
          throw new Error(
            `No se pudieron obtener los objetos pendientes (${response.status})`,
          );
        }

        const data = await response.json();
        setObjects(data.items);
        setPagination(data);
      } catch (requestError) {
        if (requestError.name !== "AbortError") {
          setError(requestError.message);
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [isUserScope, filters],
  );

  useEffect(() => {
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchPendingObjects(controller.signal, 1, filters);
    return () => controller.abort();
  }, [fetchPendingObjects, filters]);

  const refetch = useCallback(
    (page = pagination.page) =>
      fetchPendingObjects(undefined, page),
    [fetchPendingObjects, pagination.page],
  );

  const goToPage = useCallback(
    (page) => fetchPendingObjects(undefined, page),
    [fetchPendingObjects],
  );

  const applyFilters = useCallback((nextFilters) => {
    setFilters(nextFilters);
  }, []);

  return {
    objects,
    loading,
    error,
    refetch,
    goToPage,
    pagination,
    isUserScope,
    filters,
    applyFilters,
  };
}
