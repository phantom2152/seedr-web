import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, api } from "../lib/api";

export type FolderItem = {
  id: number;
  name: string;
  size: number;
};

export type FileItem = {
  id: number;
  name: string;
  size: number;
};

export type FolderListing = {
  id: number;
  folders: FolderItem[];
  files: FileItem[];
};

export type FolderSpace = {
  used: number;
  max: number;
};

type FolderResponse = FolderListing & {
  space: FolderSpace;
};

type EntryType = "file" | "folder";

const ROOT_KEY = "root";

export function useFolders(
  folderId: number | null,
  onUnauthorized: () => void,
  onFolderNotFound: () => void,
) {
  const key = folderId === null ? ROOT_KEY : String(folderId);
  const [listing, setListing] = useState<FolderListing | null>(null);
  const [listingKey, setListingKey] = useState("");
  const [space, setSpace] = useState<FolderSpace | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [errorKey, setErrorKey] = useState("");
  const [reloadVersion, setReloadVersion] = useState(0);
  const cacheRef = useRef(new Map<string, FolderListing>());
  const spaceRef = useRef<FolderSpace | null>(null);
  const generationRef = useRef(0);
  const requestIdRef = useRef(0);
  const inFlightRef = useRef(new Map<string, number>());
  const currentKeyRef = useRef(key);
  currentKeyRef.current = key;
  const unauthorizedRef = useRef(onUnauthorized);
  unauthorizedRef.current = onUnauthorized;
  const notFoundRef = useRef(onFolderNotFound);
  notFoundRef.current = onFolderNotFound;

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    const generation = generationRef.current;
    let active = true;
    const cached = cacheRef.current.get(key);

    setError("");
    setErrorKey("");

    if (cached) {
      setListing(cached);
      setListingKey(key);
      setLoading(false);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    inFlightRef.current.set(key, (inFlightRef.current.get(key) ?? 0) + 1);
    const endpoint =
      folderId === null ? "/api/files/root" : `/api/files/folder/${folderId}`;

    api<FolderResponse>(endpoint)
      .then((response) => {
        if (
          !active ||
          requestId !== requestIdRef.current ||
          generation !== generationRef.current
        ) {
          return;
        }

        const { space: responseSpace, ...nextListing } = response;
        cacheRef.current.set(key, nextListing);
        spaceRef.current = responseSpace;
        setSpace(responseSpace);
        setListing(nextListing);
        setListingKey(key);
      })
      .catch((cause: unknown) => {
        if (
          !active ||
          requestId !== requestIdRef.current ||
          generation !== generationRef.current
        ) {
          return;
        }
        if (cause instanceof ApiError && cause.status === 401) {
          unauthorizedRef.current();
          return;
        }
        if (cause instanceof ApiError && cause.status === 404 && folderId !== null) {
          generationRef.current += 1;
          cacheRef.current.clear();
          setListing(null);
          setListingKey("");
          notFoundRef.current();
          return;
        }
        setError(cause instanceof Error ? cause.message : "Unable to load folder");
        setErrorKey(key);
      })
      .finally(() => {
        const remaining = (inFlightRef.current.get(key) ?? 1) - 1;
        if (remaining > 0) {
          inFlightRef.current.set(key, remaining);
        } else {
          inFlightRef.current.delete(key);
        }
        if (active && requestId === requestIdRef.current) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [folderId, key, reloadVersion]);

  const clearAndReload = useCallback(() => {
    generationRef.current += 1;
    cacheRef.current.clear();
    setListing(null);
    setListingKey("");
    setError("");
    setErrorKey("");
    setLoading(true);
    setReloadVersion((version) => version + 1);
  }, []);

  const removeItem = useCallback(
    (
      type: EntryType,
      id: number,
      size: number,
      parentFolderId: number | null,
      ancestorIds: number[],
    ) => {
      const currentKey = currentKeyRef.current;
      const reloadAfterInvalidation =
        (inFlightRef.current.get(currentKey) ?? 0) > 0;
      const parentKey =
        parentFolderId === null ? ROOT_KEY : String(parentFolderId);
      generationRef.current += 1;

      const parentListing = cacheRef.current.get(parentKey);
      if (parentListing) {
        const nextListing =
          type === "file"
            ? {
                ...parentListing,
                files: parentListing.files.filter((file) => file.id !== id),
              }
            : {
                ...parentListing,
                folders: parentListing.folders.filter(
                  (folder) => folder.id !== id,
                ),
              };
        cacheRef.current.set(parentKey, nextListing);
        if (currentKeyRef.current === parentKey && listingKey === parentKey) {
          setListing(nextListing);
        }
      }

      for (let index = 0; index < ancestorIds.length; index += 1) {
        const parentKey =
          index === 0 ? ROOT_KEY : String(ancestorIds[index - 1]);
        const ancestorListing = cacheRef.current.get(parentKey);
        if (!ancestorListing) {
          continue;
        }
        const ancestorId = ancestorIds[index];
        cacheRef.current.set(parentKey, {
          ...ancestorListing,
          folders: ancestorListing.folders.map((folder) =>
            folder.id === ancestorId
              ? { ...folder, size: Math.max(0, folder.size - size) }
              : folder,
          ),
        });
      }

      if (type === "folder") {
        const descendants = [id];
        const visited = new Set<number>();
        while (descendants.length > 0) {
          const descendantId = descendants.pop()!;
          if (visited.has(descendantId)) {
            continue;
          }
          visited.add(descendantId);
          const descendant = cacheRef.current.get(String(descendantId));
          if (descendant) {
            descendants.push(...descendant.folders.map((folder) => folder.id));
          }
          cacheRef.current.delete(String(descendantId));
        }
      }

      if (spaceRef.current) {
        const nextSpace = {
          ...spaceRef.current,
          used: Math.max(0, spaceRef.current.used - size),
        };
        spaceRef.current = nextSpace;
        setSpace(nextSpace);
      }

      if (reloadAfterInvalidation) {
        cacheRef.current.delete(currentKey);
        setListing(null);
        setListingKey("");
        setLoading(true);
        setReloadVersion((version) => version + 1);
      }
    },
    [listingKey],
  );

  const cachedListing = cacheRef.current.get(key);
  const visibleListing =
    cachedListing ?? (listingKey === key ? listing : null);

  return {
    listing: visibleListing,
    space,
    loading: cachedListing ? false : loading,
    error: errorKey === key ? error : "",
    clearAndReload,
    removeItem,
  };
}
