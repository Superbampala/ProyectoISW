import { useCallback, useState } from "react";
import { API_URL, getAuthHeaders } from "../api/config";

export function useEditObjectPhotos() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const addPhotos = useCallback(async (id, files) => {
    if (!files.length) return;
    setLoading(true);
    setError(null);
    try {
      const body = new FormData();
      files.forEach((file) => body.append("fotos", file));
      const response = await fetch(`${API_URL}/objects/${id}/photos`, {
        method: "POST",
        headers: getAuthHeaders(),
        body,
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data.error || "No se pudieron agregar las fotografías",
        );
      }
      return data;
    } catch (requestError) {
      setError(requestError.message);
      throw requestError;
    } finally {
      setLoading(false);
    }
  }, []);

  const removePhoto = useCallback(async (objectId, photoId) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `${API_URL}/objects/${objectId}/photos/${photoId}`,
        {
          method: "DELETE",
          headers: getAuthHeaders(),
        },
      );
      if (!response.ok) {
        const data = await response.json();
        throw new Error(
          data.error || "No se pudo eliminar la fotografía",
        );
      }
    } catch (requestError) {
      setError(requestError.message);
      throw requestError;
    } finally {
      setLoading(false);
    }
  }, []);

  return { addPhotos, removePhoto, loading, error };
}
