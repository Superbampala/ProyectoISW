import { useCallback, useEffect, useState } from "react";
import { API_URL, getAuthHeaders, getSession } from "../api/config";

export function useGetApprovedObjects(
  userRole = getSession()?.usuario?.rol,
) {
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

  const fetchApprovedObjects = useCallback(
    async (signal, page = 1, activeFilters = filters) => {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams({
        page: String(page),
        limit: "6",
      });
      if (activeFilters.categoria)
        params.set("categoria", activeFilters.categoria);
      if (activeFilters.puntoId)
        params.set("puntoId", activeFilters.puntoId);
      if (activeFilters.desde) params.set("desde", activeFilters.desde);
      if (activeFilters.hasta) params.set("hasta", activeFilters.hasta);

      const endpoint =
        userRole === "ADMIN_PUNTO"
          ? "/objects/admin/approved"
          : "/objects";

      try {
        const response = await fetch(
          `${API_URL}${endpoint}?${params.toString()}`,
          { signal, headers: getAuthHeaders() },
        );
        if (!response.ok) {
          throw new Error(
            `No se pudieron obtener los objetos aprobados (${response.status})`,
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
    [filters, userRole],
  );

  useEffect(() => {
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchApprovedObjects(controller.signal, 1, filters);
    return () => controller.abort();
  }, [fetchApprovedObjects, filters]);

  const refetch = useCallback(
    (page = pagination.page) =>
      fetchApprovedObjects(undefined, page),
    [fetchApprovedObjects, pagination.page],
  );

  const goToPage = useCallback(
    (page) => fetchApprovedObjects(undefined, page),
    [fetchApprovedObjects],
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
    filters,
    applyFilters,
  };
}
