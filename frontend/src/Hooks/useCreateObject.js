import { useCallback, useEffect, useState } from "react";
import { API_URL, getAuthHeaders } from "../api/config";

export function useCreateObject() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [confirmation, setConfirmation] = useState(null);

  const createObject = useCallback(async (objectData) => {
    setLoading(true);
    setError(null);
    setFieldErrors({});
    setConfirmation(null);

    try {
      const body = new FormData();
      Object.entries(objectData).forEach(([key, value]) => {
        if (key === "fotos") {
          value.forEach((file) => body.append("fotos", file));
        } else {
          body.append(key, value);
        }
      });

      const response = await fetch(`${API_URL}/objects`, {
        method: "POST",
        headers: getAuthHeaders(),
        body,
      });
      const data = await response.json();
      if (!response.ok) {
        const errors = Object.fromEntries(
          (data.detalles || []).map(({ campo, mensaje }) => [campo, mensaje]),
        );
        setFieldErrors(errors);
        throw new Error(
          data.error ||
            `No se pudo registrar el objeto (${response.status})`,
        );
      }

      setConfirmation(data.message);
      return data;
    } catch (requestError) {
      setError(requestError.message);
      throw requestError;
    } finally {
      setLoading(false);
    }
  }, []);

  return { createObject, loading, error, fieldErrors, confirmation };
}

export function useDeliveryPoints() {
  const [points, setPoints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    fetch(`${API_URL}/objects/puntos-entrega`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "No se pudieron cargar los puntos");
        }
        setPoints(data);
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, []);

  return { points, loading, error };
}
